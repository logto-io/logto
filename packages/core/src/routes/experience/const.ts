const prefix = '/experience';

export const experienceRoutes = Object.freeze({
  prefix,
  interaction: `${prefix}/interaction`,
  identification: `${prefix}/identification`,
  verification: `${prefix}/verification`,
  profile: `${prefix}/profile`,
  mfa: `${prefix}/profile/mfa`,
  abort: `${prefix}/abort`,
  directSignIn: `${prefix}/interaction/direct-sign-in`,
  selectAccount: `${prefix}/interaction/select-account`,
});
