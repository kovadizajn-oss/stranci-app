// Nadležna policijska uprava prema mjestu boravka radnika (grad u adresi smještaja).
// PU zagrebačka pokriva Grad Zagreb i Zagrebačku županiju.

const PU: Record<string, string[]> = {
  'zagrebačka': ['zagreb', 'sesvete', 'velika gorica', 'vukovina', 'luka', 'samobor', 'zaprešić', 'zapresic', 'sveta nedelja', 'kerestinec',
    'dugo selo', 'ivanić-grad', 'ivanic grad', 'vrbovec', 'jastrebarsko', 'sveti ivan zelina', 'rugvica', 'brdovec', 'stupnik', 'lučko',
    'hrvatski leskovac', 'bestovje', 'rakitje', 'kosnica', 'mičevec', 'kušanec', 'pokupsko', 'pisarovina', 'kloštar ivanić',
    'brckovljani', 'pušća', 'marija gorica', 'bistra', 'dubrava', 'farkaševac', 'gradec', 'orle', 'kravarsko', 'krašić', 'žumberak',
    'klinča sela', 'novo čiče', 'buševec', 'lekenik', 'odra', 'jakovlje'],
  'splitsko-dalmatinska': ['split', 'solin', 'kaštela', 'trogir', 'sinj', 'omiš', 'makarska', 'imotski', 'podstrana', 'dugopolje', 'vrgorac', 'supetar', 'hvar', 'stari grad', 'bol'],
  'primorsko-goranska': ['rijeka', 'opatija', 'kastav', 'crikvenica', 'krk', 'mali lošinj', 'rab', 'kraljevica', 'bakar', 'delnice', 'viškovo', 'matulji', 'novi vinodolski', 'čavle', 'kostrena', 'omišalj', 'malinska'],
  'osječko-baranjska': ['osijek', 'đakovo', 'našice', 'valpovo', 'beli manastir', 'belišće', 'donji miholjac', 'čepin', 'darda'],
  'istarska': ['pula', 'poreč', 'rovinj', 'umag', 'pazin', 'labin', 'novigrad', 'buje', 'medulin', 'fažana', 'vodnjan', 'buzet'],
  'zadarska': ['zadar', 'biograd na moru', 'benkovac', 'nin', 'pag', 'obrovac', 'sukošan', 'bibinje', 'novalja'],
  'šibensko-kninska': ['šibenik', 'knin', 'vodice', 'drniš', 'skradin', 'primošten', 'pirovac', 'tisno'],
  'dubrovačko-neretvanska': ['dubrovnik', 'metković', 'ploče', 'korčula', 'opuzen', 'cavtat', 'župa dubrovačka', 'ston'],
  'varaždinska': ['varaždin', 'ivanec', 'novi marof', 'lepoglava', 'ludbreg', 'varaždinske toplice'],
  'međimurska': ['čakovec', 'prelog', 'mursko središće', 'kotoriba', 'nedelišće'],
  'krapinsko-zagorska': ['krapina', 'zabok', 'oroslavje', 'donja stubica', 'zlatar', 'pregrada', 'klanjec', 'oroslavlje', 'bedekovčina'],
  'koprivničko-križevačka': ['koprivnica', 'križevci', 'đurđevac'],
  'bjelovarsko-bilogorska': ['bjelovar', 'daruvar', 'garešnica', 'čazma', 'grubišno polje'],
  'virovitičko-podravska': ['virovitica', 'slatina', 'orahovica'],
  'požeško-slavonska': ['požega', 'pleternica', 'pakrac', 'lipik', 'kutjevo'],
  'brodsko-posavska': ['slavonski brod', 'nova gradiška', 'oriovac'],
  'vukovarsko-srijemska': ['vukovar', 'vinkovci', 'županja', 'ilok'],
  'karlovačka': ['karlovac', 'ogulin', 'duga resa', 'slunj', 'ozalj'],
  'sisačko-moslavačka': ['sisak', 'petrinja', 'kutina', 'novska', 'glina', 'popovača', 'hrvatska kostajnica'],
  'ličko-senjska': ['gospić', 'otočac', 'senj', 'korenica', 'plitvička jezera'],
}

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')

/** "Policijska uprava zagrebačka" iz adrese (traži naziv mjesta), ili null ako mjesto nije prepoznato */
export function policijskaUprava(adresa: string | null | undefined): string | null {
  if (!adresa) return null
  // Samo dio adrese iza zareza (mjesto), da se ne prepozna naziv ulice
  const dijelovi = adresa.split(',').map(x => x.trim()).filter(Boolean)
  const mjesto = dijelovi.length > 1 ? dijelovi.slice(1).join(' ') : dijelovi[0] || ''
  const a = ` ${fold(mjesto).replace(/[^a-z0-9]+/g, ' ')} `
  // Duži nazivi prvi ("velika gorica" prije "gorica", "slavonski brod" prije "brod")
  const parovi = Object.entries(PU).flatMap(([pu, mjesta]) => mjesta.map(m => [pu, m] as const))
    .sort((x, y) => y[1].length - x[1].length)
  for (const [pu, m] of parovi) {
    const k = ` ${fold(m).replace(/[^a-z0-9]+/g, ' ').trim()} `
    if (a.includes(k)) return `Policijska uprava ${pu}`
  }
  return null
}
