/**
 * The characters of the GSM 03.38 basic character set and its extension table.
 */
const gsm7Regex =
  /^[\w\n\f\r !"#$%&'()*+,./:;<=>?@[\\\]^{|}~¡£¤¥§¿ÄÅÆÇÉÑÖØÜßàäåæèéìñòöøùüΓΔΘΛΞΠΣΦΨΩ€-]*$/;

/** Check whether the text can be sent with the GSM-7 encoding without losing characters. */
export const isGsm7Text = (text: string) => gsm7Regex.test(text);
