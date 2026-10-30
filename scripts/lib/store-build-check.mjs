export function assertStoreBuildMatches(build, {platform, projectId, appIdentifier}) {
  if(build.status!=='FINISHED')throw Error('Det valgte EAS-build er ikke færdigt.');
  if(build.platform?.toLowerCase()!==platform)throw Error('Det valgte build er til en anden platform.');
  if(build.app?.id!==projectId)throw Error('Det valgte build tilhører et andet Expo-projekt.');
  if(build.appIdentifier!==appIdentifier)throw Error(`Buildets app-ID ${build.appIdentifier??'(ukendt)'} matcher ikke ${appIdentifier}. Byg en ny version med det korrekte ID før upload.`);
}
