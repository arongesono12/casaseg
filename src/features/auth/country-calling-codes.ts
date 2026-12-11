import { regionForTimeZone } from '@/features/auth/timezone-regions';

// Códigos de llamada de libphonenumber-js 1.13.15 (metadata.min.json).
// Nombres de región almacenados para funcionar también sin Intl en el dispositivo.
export const countryCallingCodes = [
  ["AF","+93","Afganistán","Afghanistan","Afghanistan"],
  ["AL","+355","Albania","Albanie","Albania"],
  ["DE","+49","Alemania","Allemagne","Germany"],
  ["AD","+376","Andorra","Andorre","Andorra"],
  ["AO","+244","Angola","Angola","Angola"],
  ["AI","+1","Anguila","Anguilla","Anguilla"],
  ["AG","+1","Antigua y Barbuda","Antigua-et-Barbuda","Antigua & Barbuda"],
  ["SA","+966","Arabia Saudí","Arabie saoudite","Saudi Arabia"],
  ["DZ","+213","Argelia","Algérie","Algeria"],
  ["AR","+54","Argentina","Argentine","Argentina"],
  ["AM","+374","Armenia","Arménie","Armenia"],
  ["AW","+297","Aruba","Aruba","Aruba"],
  ["AU","+61","Australia","Australie","Australia"],
  ["AT","+43","Austria","Autriche","Austria"],
  ["AZ","+994","Azerbaiyán","Azerbaïdjan","Azerbaijan"],
  ["BS","+1","Bahamas","Bahamas","Bahamas"],
  ["BD","+880","Bangladés","Bangladesh","Bangladesh"],
  ["BB","+1","Barbados","Barbade","Barbados"],
  ["BH","+973","Baréin","Bahreïn","Bahrain"],
  ["BE","+32","Bélgica","Belgique","Belgium"],
  ["BZ","+501","Belice","Belize","Belize"],
  ["BJ","+229","Benín","Bénin","Benin"],
  ["BM","+1","Bermudas","Bermudes","Bermuda"],
  ["BY","+375","Bielorrusia","Biélorussie","Belarus"],
  ["BO","+591","Bolivia","Bolivie","Bolivia"],
  ["BA","+387","Bosnia y Herzegovina","Bosnie-Herzégovine","Bosnia & Herzegovina"],
  ["BW","+267","Botsuana","Botswana","Botswana"],
  ["BR","+55","Brasil","Brésil","Brazil"],
  ["BN","+673","Brunéi","Brunei","Brunei"],
  ["BG","+359","Bulgaria","Bulgarie","Bulgaria"],
  ["BF","+226","Burkina Faso","Burkina Faso","Burkina Faso"],
  ["BI","+257","Burundi","Burundi","Burundi"],
  ["BT","+975","Bután","Bhoutan","Bhutan"],
  ["CV","+238","Cabo Verde","Cap-Vert","Cape Verde"],
  ["KH","+855","Camboya","Cambodge","Cambodia"],
  ["CM","+237","Camerún","Cameroun","Cameroon"],
  ["CA","+1","Canadá","Canada","Canada"],
  ["BQ","+599","Caribe neerlandés","Pays-Bas caribéens","Caribbean Netherlands"],
  ["QA","+974","Catar","Qatar","Qatar"],
  ["TD","+235","Chad","Tchad","Chad"],
  ["CZ","+420","Chequia","Tchéquie","Czechia"],
  ["CL","+56","Chile","Chili","Chile"],
  ["CN","+86","China","Chine","China"],
  ["CY","+357","Chipre","Chypre","Cyprus"],
  ["VA","+39","Ciudad del Vaticano","État de la Cité du Vatican","Vatican City"],
  ["CO","+57","Colombia","Colombie","Colombia"],
  ["KM","+269","Comoras","Comores","Comoros"],
  ["CG","+242","Congo","Congo-Brazzaville","Congo - Brazzaville"],
  ["KP","+850","Corea del Norte","Corée du Nord","North Korea"],
  ["KR","+82","Corea del Sur","Corée du Sud","South Korea"],
  ["CR","+506","Costa Rica","Costa Rica","Costa Rica"],
  ["CI","+225","Côte d’Ivoire","Côte d’Ivoire","Côte d’Ivoire"],
  ["HR","+385","Croacia","Croatie","Croatia"],
  ["CU","+53","Cuba","Cuba","Cuba"],
  ["CW","+599","Curazao","Curaçao","Curaçao"],
  ["DK","+45","Dinamarca","Danemark","Denmark"],
  ["DM","+1","Dominica","Dominique","Dominica"],
  ["EC","+593","Ecuador","Équateur","Ecuador"],
  ["EG","+20","Egipto","Égypte","Egypt"],
  ["SV","+503","El Salvador","Salvador","El Salvador"],
  ["AE","+971","Emiratos Árabes Unidos","Émirats arabes unis","United Arab Emirates"],
  ["ER","+291","Eritrea","Érythrée","Eritrea"],
  ["SK","+421","Eslovaquia","Slovaquie","Slovakia"],
  ["SI","+386","Eslovenia","Slovénie","Slovenia"],
  ["ES","+34","España","Espagne","Spain"],
  ["US","+1","Estados Unidos","États-Unis","United States"],
  ["EE","+372","Estonia","Estonie","Estonia"],
  ["SZ","+268","Esuatini","Eswatini","Eswatini"],
  ["ET","+251","Etiopía","Éthiopie","Ethiopia"],
  ["PH","+63","Filipinas","Philippines","Philippines"],
  ["FI","+358","Finlandia","Finlande","Finland"],
  ["FJ","+679","Fiyi","Fidji","Fiji"],
  ["FR","+33","Francia","France","France"],
  ["GA","+241","Gabón","Gabon","Gabon"],
  ["GM","+220","Gambia","Gambie","Gambia"],
  ["GE","+995","Georgia","Géorgie","Georgia"],
  ["GH","+233","Ghana","Ghana","Ghana"],
  ["GI","+350","Gibraltar","Gibraltar","Gibraltar"],
  ["GD","+1","Granada","Grenade","Grenada"],
  ["GR","+30","Grecia","Grèce","Greece"],
  ["GL","+299","Groenlandia","Groenland","Greenland"],
  ["GP","+590","Guadalupe","Guadeloupe","Guadeloupe"],
  ["GU","+1","Guam","Guam","Guam"],
  ["GT","+502","Guatemala","Guatemala","Guatemala"],
  ["GF","+594","Guayana Francesa","Guyane française","French Guiana"],
  ["GG","+44","Guernesey","Guernesey","Guernsey"],
  ["GN","+224","Guinea","Guinée","Guinea"],
  ["GQ","+240","Guinea Ecuatorial","Guinée équatoriale","Equatorial Guinea"],
  ["GW","+245","Guinea-Bisáu","Guinée-Bissau","Guinea-Bissau"],
  ["GY","+592","Guyana","Guyana","Guyana"],
  ["HT","+509","Haití","Haïti","Haiti"],
  ["HN","+504","Honduras","Honduras","Honduras"],
  ["HU","+36","Hungría","Hongrie","Hungary"],
  ["IN","+91","India","Inde","India"],
  ["ID","+62","Indonesia","Indonésie","Indonesia"],
  ["IQ","+964","Irak","Irak","Iraq"],
  ["IR","+98","Irán","Iran","Iran"],
  ["IE","+353","Irlanda","Irlande","Ireland"],
  ["AC","+247","Isla Ascensión","Île de l’Ascension","Ascension Island"],
  ["IM","+44","Isla de Man","Île de Man","Isle of Man"],
  ["CX","+61","Isla de Navidad","Île Christmas","Christmas Island"],
  ["NF","+672","Isla Norfolk","Île Norfolk","Norfolk Island"],
  ["IS","+354","Islandia","Islande","Iceland"],
  ["AX","+358","Islas Aland","Îles Åland","Åland Islands"],
  ["KY","+1","Islas Caimán","Îles Caïmans","Cayman Islands"],
  ["CC","+61","Islas Cocos","Îles Cocos","Cocos (Keeling) Islands"],
  ["CK","+682","Islas Cook","Îles Cook","Cook Islands"],
  ["FO","+298","Islas Feroe","Îles Féroé","Faroe Islands"],
  ["FK","+500","Islas Malvinas","Îles Malouines","Falkland Islands"],
  ["MP","+1","Islas Marianas del Norte","Îles Mariannes du Nord","Northern Mariana Islands"],
  ["MH","+692","Islas Marshall","Îles Marshall","Marshall Islands"],
  ["SB","+677","Islas Salomón","Îles Salomon","Solomon Islands"],
  ["TC","+1","Islas Turcas y Caicos","Îles Turques-et-Caïques","Turks & Caicos Islands"],
  ["VG","+1","Islas Vírgenes Británicas","Îles Vierges britanniques","British Virgin Islands"],
  ["VI","+1","Islas Vírgenes de EE. UU.","Îles Vierges des États-Unis","U.S. Virgin Islands"],
  ["IL","+972","Israel","Israël","Israel"],
  ["IT","+39","Italia","Italie","Italy"],
  ["JM","+1","Jamaica","Jamaïque","Jamaica"],
  ["JP","+81","Japón","Japon","Japan"],
  ["JE","+44","Jersey","Jersey","Jersey"],
  ["JO","+962","Jordania","Jordanie","Jordan"],
  ["KZ","+7","Kazajistán","Kazakhstan","Kazakhstan"],
  ["KE","+254","Kenia","Kenya","Kenya"],
  ["KG","+996","Kirguistán","Kirghizstan","Kyrgyzstan"],
  ["KI","+686","Kiribati","Kiribati","Kiribati"],
  ["XK","+383","Kosovo","Kosovo","Kosovo"],
  ["KW","+965","Kuwait","Koweït","Kuwait"],
  ["LA","+856","Laos","Laos","Laos"],
  ["LS","+266","Lesoto","Lesotho","Lesotho"],
  ["LV","+371","Letonia","Lettonie","Latvia"],
  ["LB","+961","Líbano","Liban","Lebanon"],
  ["LR","+231","Liberia","Liberia","Liberia"],
  ["LY","+218","Libia","Libye","Libya"],
  ["LI","+423","Liechtenstein","Liechtenstein","Liechtenstein"],
  ["LT","+370","Lituania","Lituanie","Lithuania"],
  ["LU","+352","Luxemburgo","Luxembourg","Luxembourg"],
  ["MK","+389","Macedonia del Norte","Macédoine du Nord","North Macedonia"],
  ["MG","+261","Madagascar","Madagascar","Madagascar"],
  ["MY","+60","Malasia","Malaisie","Malaysia"],
  ["MW","+265","Malaui","Malawi","Malawi"],
  ["MV","+960","Maldivas","Maldives","Maldives"],
  ["ML","+223","Mali","Mali","Mali"],
  ["MT","+356","Malta","Malte","Malta"],
  ["MA","+212","Marruecos","Maroc","Morocco"],
  ["MQ","+596","Martinica","Martinique","Martinique"],
  ["MU","+230","Mauricio","Maurice","Mauritius"],
  ["MR","+222","Mauritania","Mauritanie","Mauritania"],
  ["YT","+262","Mayotte","Mayotte","Mayotte"],
  ["MX","+52","México","Mexique","Mexico"],
  ["FM","+691","Micronesia","Micronésie","Micronesia"],
  ["MD","+373","Moldavia","Moldavie","Moldova"],
  ["MC","+377","Mónaco","Monaco","Monaco"],
  ["MN","+976","Mongolia","Mongolie","Mongolia"],
  ["ME","+382","Montenegro","Monténégro","Montenegro"],
  ["MS","+1","Montserrat","Montserrat","Montserrat"],
  ["MZ","+258","Mozambique","Mozambique","Mozambique"],
  ["MM","+95","Myanmar (Birmania)","Myanmar (Birmanie)","Myanmar (Burma)"],
  ["NA","+264","Namibia","Namibie","Namibia"],
  ["NR","+674","Nauru","Nauru","Nauru"],
  ["NP","+977","Nepal","Népal","Nepal"],
  ["NI","+505","Nicaragua","Nicaragua","Nicaragua"],
  ["NE","+227","Níger","Niger","Niger"],
  ["NG","+234","Nigeria","Nigeria","Nigeria"],
  ["NU","+683","Niue","Niue","Niue"],
  ["NO","+47","Noruega","Norvège","Norway"],
  ["NC","+687","Nueva Caledonia","Nouvelle-Calédonie","New Caledonia"],
  ["NZ","+64","Nueva Zelanda","Nouvelle-Zélande","New Zealand"],
  ["OM","+968","Omán","Oman","Oman"],
  ["NL","+31","Países Bajos","Pays-Bas","Netherlands"],
  ["PK","+92","Pakistán","Pakistan","Pakistan"],
  ["PW","+680","Palaos","Palaos","Palau"],
  ["PA","+507","Panamá","Panama","Panama"],
  ["PG","+675","Papúa Nueva Guinea","Papouasie-Nouvelle-Guinée","Papua New Guinea"],
  ["PY","+595","Paraguay","Paraguay","Paraguay"],
  ["PE","+51","Perú","Pérou","Peru"],
  ["PF","+689","Polinesia Francesa","Polynésie française","French Polynesia"],
  ["PL","+48","Polonia","Pologne","Poland"],
  ["PT","+351","Portugal","Portugal","Portugal"],
  ["PR","+1","Puerto Rico","Porto Rico","Puerto Rico"],
  ["HK","+852","RAE de Hong Kong (China)","R.A.S. chinoise de Hong Kong","Hong Kong SAR China"],
  ["MO","+853","RAE de Macao (China)","R.A.S. chinoise de Macao","Macao SAR China"],
  ["GB","+44","Reino Unido","Royaume-Uni","United Kingdom"],
  ["CF","+236","República Centroafricana","République centrafricaine","Central African Republic"],
  ["CD","+243","República Democrática del Congo","Congo-Kinshasa","Congo - Kinshasa"],
  ["DO","+1","República Dominicana","République dominicaine","Dominican Republic"],
  ["RE","+262","Reunión","La Réunion","Réunion"],
  ["RW","+250","Ruanda","Rwanda","Rwanda"],
  ["RO","+40","Rumanía","Roumanie","Romania"],
  ["RU","+7","Rusia","Russie","Russia"],
  ["EH","+212","Sáhara Occidental","Sahara occidental","Western Sahara"],
  ["WS","+685","Samoa","Samoa","Samoa"],
  ["AS","+1","Samoa Americana","Samoa américaines","American Samoa"],
  ["BL","+590","San Bartolomé","Saint-Barthélemy","St. Barthélemy"],
  ["KN","+1","San Cristóbal y Nieves","Saint-Christophe-et-Niévès","St. Kitts & Nevis"],
  ["SM","+378","San Marino","Saint-Marin","San Marino"],
  ["MF","+590","San Martín","Saint-Martin","St. Martin"],
  ["PM","+508","San Pedro y Miquelón","Saint-Pierre-et-Miquelon","St. Pierre & Miquelon"],
  ["VC","+1","San Vicente y las Granadinas","Saint-Vincent-et-les Grenadines","St. Vincent & Grenadines"],
  ["SH","+290","Santa Elena","Sainte-Hélène","St. Helena"],
  ["LC","+1","Santa Lucía","Sainte-Lucie","St. Lucia"],
  ["ST","+239","Santo Tomé y Príncipe","Sao Tomé-et-Principe","São Tomé & Príncipe"],
  ["SN","+221","Senegal","Sénégal","Senegal"],
  ["RS","+381","Serbia","Serbie","Serbia"],
  ["SC","+248","Seychelles","Seychelles","Seychelles"],
  ["SL","+232","Sierra Leona","Sierra Leone","Sierra Leone"],
  ["SG","+65","Singapur","Singapour","Singapore"],
  ["SX","+1","Sint Maarten","Saint-Martin (partie néerlandaise)","Sint Maarten"],
  ["SY","+963","Siria","Syrie","Syria"],
  ["SO","+252","Somalia","Somalie","Somalia"],
  ["LK","+94","Sri Lanka","Sri Lanka","Sri Lanka"],
  ["ZA","+27","Sudáfrica","Afrique du Sud","South Africa"],
  ["SD","+249","Sudán","Soudan","Sudan"],
  ["SS","+211","Sudán del Sur","Soudan du Sud","South Sudan"],
  ["SE","+46","Suecia","Suède","Sweden"],
  ["CH","+41","Suiza","Suisse","Switzerland"],
  ["SR","+597","Surinam","Suriname","Suriname"],
  ["SJ","+47","Svalbard y Jan Mayen","Svalbard et Jan Mayen","Svalbard & Jan Mayen"],
  ["TH","+66","Tailandia","Thaïlande","Thailand"],
  ["TW","+886","Taiwán","Taïwan","Taiwan"],
  ["TZ","+255","Tanzania","Tanzanie","Tanzania"],
  ["TJ","+992","Tayikistán","Tadjikistan","Tajikistan"],
  ["IO","+246","Territorio Británico del Océano Índico","Territoire britannique de l’océan Indien","British Indian Ocean Territory"],
  ["PS","+970","Territorios Palestinos","Territoires palestiniens","Palestinian Territories"],
  ["TL","+670","Timor-Leste","Timor oriental","Timor-Leste"],
  ["TG","+228","Togo","Togo","Togo"],
  ["TK","+690","Tokelau","Tokelau","Tokelau"],
  ["TO","+676","Tonga","Tonga","Tonga"],
  ["TT","+1","Trinidad y Tobago","Trinité-et-Tobago","Trinidad & Tobago"],
  ["TA","+290","Tristán de Acuña","Tristan da Cunha","Tristan da Cunha"],
  ["TN","+216","Túnez","Tunisie","Tunisia"],
  ["TM","+993","Turkmenistán","Turkménistan","Turkmenistan"],
  ["TR","+90","Turquía","Turquie","Türkiye"],
  ["TV","+688","Tuvalu","Tuvalu","Tuvalu"],
  ["UA","+380","Ucrania","Ukraine","Ukraine"],
  ["UG","+256","Uganda","Ouganda","Uganda"],
  ["UY","+598","Uruguay","Uruguay","Uruguay"],
  ["UZ","+998","Uzbekistán","Ouzbékistan","Uzbekistan"],
  ["VU","+678","Vanuatu","Vanuatu","Vanuatu"],
  ["VE","+58","Venezuela","Venezuela","Venezuela"],
  ["VN","+84","Vietnam","Viêt Nam","Vietnam"],
  ["WF","+681","Wallis y Futuna","Wallis-et-Futuna","Wallis & Futuna"],
  ["YE","+967","Yemen","Yémen","Yemen"],
  ["DJ","+253","Yibuti","Djibouti","Djibouti"],
  ["ZM","+260","Zambia","Zambie","Zambia"],
  ["ZW","+263","Zimbabue","Zimbabwe","Zimbabwe"],
] as const;

export type CountryCallingCode = (typeof countryCallingCodes)[number];

export const defaultCallingCountry = countryCallingCodes.find(([region]) => region === 'GQ')!;

export function callingCountryForRegion(regionCode: string | null | undefined): CountryCallingCode {
  return countryCallingCodes.find(([region]) => region === regionCode?.toUpperCase()) ?? defaultCallingCountry;
}

const nameIndex = { es: 2, fr: 3, en: 4 } as const;

/**
 * Nombre del país en el idioma de la app. No usa Intl.DisplayNames: Hermes en
 * Android no lo incluye y `new Intl.DisplayNames` lanza "undefined cannot be
 * used as a constructor". Si el código no está en la tabla se devuelve tal cual.
 */
export function regionName(regionCode: string, locale: string): string {
  const code = regionCode.toUpperCase();
  const country = countryCallingCodes.find(([region]) => region === code);
  if (!country) return code;
  const language = locale.slice(0, 2).toLowerCase();
  return country[nameIndex[language as keyof typeof nameIndex] ?? nameIndex.es];
}

/** Prefijo según la zona horaria del dispositivo; Guinea Ecuatorial si no identifica un país. */
export function callingCountryForTimeZone(timeZone: string | null | undefined): CountryCallingCode {
  return callingCountryForRegion(regionForTimeZone(timeZone));
}

// Prefijos que comparten varios países: el que se asume si la zona horaria no indica otro.
const mainRegionByCallingCode: Readonly<Record<string, string>> = {
  '+1': 'US', '+7': 'RU', '+39': 'IT', '+44': 'GB', '+47': 'NO', '+61': 'AU',
  '+212': 'MA', '+262': 'RE', '+290': 'SH', '+358': 'FI', '+590': 'GP', '+599': 'CW',
};

const callingCodes = new Set<string>(countryCallingCodes.map(([, code]) => code));

/** Prefijo de un número E.164 ("+240222…" → "+240"). Los prefijos E.164 no se solapan. */
export function callingCodeOf(phone: string): string | null {
  if (!phone.trim().startsWith('+')) return null;
  const digits = phone.replace(/\D/g, '');
  for (const length of [1, 2, 3]) {
    const code = `+${digits.slice(0, length)}`;
    if (callingCodes.has(code)) return code;
  }
  return null;
}

/** Separa un número guardado en país y número nacional para editarlo con el desplegable. */
export function splitPhoneNumber(phone: string, fallback: CountryCallingCode): { country: CountryCallingCode; nationalNumber: string } {
  const value = phone.trim();
  const code = callingCodeOf(value);
  // Los números antiguos sin prefijo se quedan tal cual con el país detectado.
  if (!code) return { country: fallback, nationalNumber: value };
  const country = fallback[1] === code
    ? fallback
    : countryCallingCodes.find(([region, regionCode]) => regionCode === code && (mainRegionByCallingCode[code] ?? region) === region) ?? fallback;
  return { country, nationalNumber: value.replace(/\D/g, '').slice(code.length - 1) };
}

export function phoneWithCallingCode(country: CountryCallingCode, nationalNumber: string): string {
  const number = nationalNumber.trim();
  return number ? `${country[1]} ${number}` : '';
}
