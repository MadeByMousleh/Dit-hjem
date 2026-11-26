"""Keep Windows awake with the screen on until another process exits.

Used when a long job is already running without the display request.
Usage: python -I scripts/forecast-v3/hold_awake.py <windows pid>
"""
import ctypes, sys

SYNCHRONIZE, INFINITE = 0x00100000, 0xFFFFFFFF
ES_CONTINUOUS, ES_SYSTEM_REQUIRED, ES_DISPLAY_REQUIRED = 0x80000000, 0x00000001, 0x00000002
kernel32 = ctypes.windll.kernel32
handle = kernel32.OpenProcess(SYNCHRONIZE, False, int(sys.argv[1]))
if not handle:
    raise SystemExit(f"Process {sys.argv[1]} not found")
kernel32.SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED)
try:
    kernel32.WaitForSingleObject(handle, INFINITE)
finally:
    kernel32.SetThreadExecutionState(ES_CONTINUOUS)
    kernel32.CloseHandle(handle)
print("job finished, screen hold released")
