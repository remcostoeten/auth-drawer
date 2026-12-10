import type { AuthErrorCode } from "../auth-errors";
import type { AuthSuccessMessageMap } from "../auth-success";
import type { AuthCopyConfig, ResolvedAuthCopyConfig, ResolvedAuthOAuthCopy } from "../copy";

type CompleteCopy = Omit<ResolvedAuthCopyConfig, "oauth"> & {
  oauth: Omit<ResolvedAuthOAuthCopy, "providers">;
};

const NL_ERRORS: Record<AuthErrorCode, string> = {
  required: "Dit veld is verplicht.",
  invalid_email: "Vul een geldig e-mailadres in.",
  weak_password: "Gebruik minstens 8 tekens.",
  password_mismatch: "De wachtwoorden zijn niet gelijk.",
  invalid_credentials: "E-mailadres of wachtwoord klopt niet.",
  email_not_verified: "Bevestig eerst je e-mailadres.",
  email_taken: "Er bestaat al een account met dit e-mailadres.",
  user_not_found: "Er is geen account met dit e-mailadres.",
  provider_unavailable: "Inloggen via deze dienst is niet beschikbaar.",
  oauth_cancelled: "Inloggen is geannuleerd.",
  popup_blocked: "Sta pop-ups toe en probeer het opnieuw.",
  invalid_code: "Deze code of link is niet geldig.",
  expired: "Deze code of link is verlopen. Vraag een nieuwe aan.",
  account_disabled: "Dit account is geblokkeerd.",
  access_denied: "Je hebt geen toegang. Vraag het de eigenaar van deze site.",
  signup_disabled: "Een account aanmaken kan nu niet.",
  account_exists_with_other_method: "Dit e-mailadres gebruikt al een andere manier van inloggen.",
  captcha_failed: "De controle is mislukt. Probeer het opnieuw.",
  password_compromised: "Dit wachtwoord is uitgelekt bij een datalek. Kies een ander wachtwoord.",
  rate_limited: "Te veel pogingen. Wacht even en probeer het opnieuw.",
  network_error: "Geen verbinding. Controleer je internet en probeer het opnieuw.",
  server_error: "Inloggen is nu niet beschikbaar. Probeer het zo opnieuw.",
  unknown: "Er ging iets mis. Probeer het opnieuw.",
};

/**
 * @name NL_COPY
 * @description Dutch copy for every text in the drawer. Pass it as `ui.copy`, or spread it and
 * override single entries.
 *
 * @example
 * <AuthDrawer adapter={adapter} ui={{ copy: { ...NL_COPY, login: { ...NL_COPY.login, title: "Hoi" } } }} />
 */
export const NL_COPY = {
  login: {
    title: "Welkom terug",
    subtitle: "Log in op je account om verder te gaan.",
    submit: "Inloggen",
    switchPrompt: "Nog geen account?",
    switchAction: "Registreren",
  },
  register: {
    title: "Account aanmaken",
    subtitle: "Maak een account aan om te beginnen.",
    submit: "Account aanmaken",
    switchPrompt: "Heb je al een account?",
    switchAction: "Inloggen",
  },
  resetPassword: {
    title: "Wachtwoord opnieuw instellen",
    subtitle: "Kies een nieuw, sterk wachtwoord voor je account.",
    submit: "Wachtwoord opslaan",
    switchPrompt: "Weet je je wachtwoord weer?",
    switchAction: "Inloggen",
  },
  magicLink: {
    title: "Inloggen met een link",
    subtitle: "We mailen je een veilige link. Geen wachtwoord nodig.",
    submit: "Mail me een inloglink",
    switchToLink: "Mail me liever een inloglink",
    switchToPassword: "Inloggen met wachtwoord",
    sentTitle: "Check je inbox",
    sentSubtitle: "We hebben een inloglink gestuurd naar {{email}}. Kijk ook in je spammap.",
    resend: "Link opnieuw sturen",
    resending: "Versturen...",
    resendCountdown: "Je kunt over {{seconds}}s een nieuwe link sturen",
    useAnotherEmail: "Ander e-mailadres gebruiken",
  },
  fields: {
    name: { label: "Naam", placeholder: "Naam" },
    email: { label: "E-mailadres", placeholder: "E-mailadres" },
    password: { label: "Wachtwoord", placeholder: "Wachtwoord" },
    confirmPassword: { label: "Herhaal wachtwoord", placeholder: "Herhaal wachtwoord" },
  },
  passwordToggle: {
    show: "Wachtwoord tonen",
    hide: "Wachtwoord verbergen",
  },
  oauth: {
    divider: "Of ga verder met e-mail",
    continueWith: "Doorgaan met {{provider}}",
    showAllSocial: "Alle inlogopties tonen",
    hideAllSocial: "Minder inlogopties tonen",
  },
  passkey: {
    continueWith: "Doorgaan met een passkey",
  },
  lastUsed: {
    label: "Laatst gebruikt",
  },
  forgotPassword: {
    label: "Wachtwoord vergeten?",
    loading: "Versturen...",
    successNotice:
      "Als er een account bestaat, hebben we instructies gestuurd om je wachtwoord te herstellen.",
    resetNotice: "Je wachtwoord is opnieuw ingesteld. Log in om verder te gaan.",
  },
  rememberMe: {
    label: "Ingelogd blijven",
  },
  footer: {
    segments: [
      {
        type: "text",
        value: "Door een account aan te maken of in te loggen, ga je akkoord met onze ",
      },
      { type: "link", label: "Voorwaarden", href: "#" },
      { type: "text", value: " en het " },
      { type: "link", label: "Privacybeleid", href: "#" },
      { type: "text", value: "." },
    ],
  },
  trigger: {
    title: "Account",
    open: "Openen",
    close: "Sluiten",
  },
  close: {
    ariaLabel: "Inlogvenster sluiten",
  },
  validation: {
    nameRequired: "Vul je naam in.",
    emailRequired: "Vul je e-mailadres in.",
    passwordRequired: "Vul je wachtwoord in.",
    confirmRequired: "Herhaal je wachtwoord.",
    passwordsMatch: "Wachtwoorden zijn gelijk.",
    passwordsMismatch: "De wachtwoorden zijn niet gelijk.",
  },
  errors: NL_ERRORS,
} satisfies CompleteCopy & AuthCopyConfig;

/**
 * @name NL_SUCCESS_MESSAGES
 * @description Dutch success messages for `ui.success.messages`.
 *
 * @example
 * <AuthDrawer adapter={adapter} config={{ ui: { copy: NL_COPY, success: { messages: NL_SUCCESS_MESSAGES } } }} />
 */
export const NL_SUCCESS_MESSAGES = {
  signIn: "Ingelogd",
  signUp: "Account aangemaakt",
  oauth: "Ingelogd via je account",
  passkey: "Ingelogd met passkey",
} satisfies AuthSuccessMessageMap;
