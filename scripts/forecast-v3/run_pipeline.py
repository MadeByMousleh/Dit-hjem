"""Run the V3 history download, backtest and yardstick scoring in one go, keeping Windows awake.

On Windows the process asks the system not to sleep or turn off the screen while it runs (SetThreadExecutionState,
the same request a media player makes). It changes no settings and ends with the process.
Each step's output goes to .tmp/huslyg-v3/pipeline.log.
Usage: python -I scripts/forecast-v3/run_pipeline.py [--skip-download] [--test-from 2025-01-01]
"""
import argparse, ctypes, os, subprocess, sys, time

LOG = os.path.join(".tmp", "huslyg-v3", "pipeline.log")
ES_CONTINUOUS, ES_SYSTEM_REQUIRED, ES_DISPLAY_REQUIRED = 0x80000000, 0x00000001, 0x00000002


def keep_awake(on):
    if os.name == "nt":
        ctypes.windll.kernel32.SetThreadExecutionState(ES_CONTINUOUS | (ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED if on else 0))


def step(name, command):
    with open(LOG, "a", encoding="utf8") as log:
        log.write(f"\n=== {time.strftime('%Y-%m-%d %H:%M:%S')} {name}: {' '.join(command)}\n")
        log.flush()
        started = time.time()
        code = subprocess.call(command, stdout=log, stderr=subprocess.STDOUT)
        log.write(f"=== {name} exit {code} after {time.time() - started:.0f} s\n")
    return code


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--skip-download", action="store_true")
    parser.add_argument("--test-from", default="2025-01-01")
    args = parser.parse_args()
    py = sys.executable
    keep_awake(True)
    try:
        if not args.skip_download:
            # Retry a few times: a failed run is simply fetched again on the next pass.
            for attempt in range(3):
                if step(f"ecmwf download pass {attempt + 1}", [py, "-I", "-W", "ignore", "scripts/forecast-v3/download_ecmwf.py", "--workers", "8"]) == 0:
                    break
        cache = os.path.join(".tmp", "huslyg-v3", "rows-lead1.parquet")
        if os.path.exists(cache):
            os.remove(cache)  # rebuild with the complete weather history
        if step("backtest", [py, "-I", "-W", "ignore", "scripts/forecast-v3/backtest.py", "--test-from", args.test_from]) != 0:
            sys.exit(1)
        step("yardstick", ["node", "scripts/score-forecast-yardstick.mjs"])
    finally:
        keep_awake(False)


if __name__ == "__main__":
    main()
