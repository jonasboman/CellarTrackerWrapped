// A made-up cellar in the same format as CellarTracker's export. Gives the same result every time.
const WINES = [
  ['Cascina Demo Barolo', 'Piedmont', 'Italy', 'Nebbiolo', 520, 10], ['Cascina Demo Langhe Nebbiolo', 'Piedmont', 'Italy', 'Nebbiolo', 240, 9],
  ['Cascina Demo Barbera d\'Alba', 'Piedmont', 'Italy', 'Barbera', 180, 6], ['Maison Exemple Brut Réserve', 'Champagne', 'France', 'Champagne Blend', 420, 8],
  ['Domaine Exemple Bourgogne Rouge', 'Burgundy', 'France', 'Pinot Noir', 390, 6], ['Domaine Exemple Mâcon-Villages', 'Burgundy', 'France', 'Chardonnay', 260, 6],
  ['Podere Prova Chianti Classico', 'Tuscany', 'Italy', 'Sangiovese', 230, 5], ['Weingut Muster Riesling Kabinett', 'Mosel', 'Germany', 'Riesling', 190, 5],
  ['Château Fictif Haut-Médoc', 'Bordeaux', 'France', 'Red Bordeaux Blend', 310, 4], ['Bodega Ficticia Rioja Reserva', 'La Rioja', 'Spain', 'Tempranillo', 210, 3],
  // Weight 0: only bought in the latest year, so that there is something new to discover.
  ['Quinta Exemplo Tinto', 'Douro', 'Portugal', 'Touriga Nacional', 200, 0], ['Weingut Muster Federspiel', 'Wachau', 'Austria', 'Grüner Veltliner', 230, 0],
];

export function demoData(thisYear = new Date().getFullYear()) {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pad = n => String(n).padStart(2, '0');
  const pool = WINES.flatMap((w, i) => Array(w[5]).fill(i));
  const bottles = [], purchases = [], notes = [];
  for (let y = thisYear - 6; y <= thisYear; y++) {
    const orders = y === thisYear ? 26 : 34 + Math.floor(rnd() * 12);
    for (let o = 0; o < orders; o++) {
      const i = y === thisYear && o % 6 === 0 ? 10 + (o / 6) % 2 : pool[Math.floor(rnd() * pool.length)], [Wine, Region, Country, MasterVarietal, cost] = WINES[i];
      const date = `${y}-${pad(1 + Math.floor(rnd() * 12))}-${pad(1 + Math.floor(rnd() * 28))}`;
      const qty = 1 + Math.floor(rnd() * 4), restaurant = rnd() < 0.04, eur = rnd() < 0.15;
      const store = restaurant ? 'Restaurant' : 'Example Wines', Vintage = String(y - 3 - Math.floor(rnd() * 4));
      const price = Math.round(cost * (0.8 + rnd() * 0.6) * (restaurant ? 2 : 1)), iWine = `${i}-${Vintage}`;
      const n = restaurant ? 1 : qty;
      purchases.push({ iWine, Region, Country, MasterVarietal, PurchaseDate: date, StoreName: store, Currency: 'SEK', ExchangeRate: eur ? '11,3' : '1', Price: String(price),
        NativePriceCurrency: eur ? 'EUR' : 'SEK', Quantity: String(n) });
      for (let k = 0; k < n; k++) {
        const b = { BottleState: '1', iWine, Vintage, Wine, Region, Country, MasterVarietal, Quantity: '1', Store: store, PurchaseDate: date,
          DeliveryDate: date, ConsumptionDate: '', ShortType: '' };
        const gone = new Date(`${date}T12:00`);
        if (!restaurant) gone.setDate(gone.getDate() + 10 + Math.floor(rnd() * rnd() * 2000));
        if (!restaurant) while (gone.getDay() % 6 && rnd() < 0.55) gone.setDate(gone.getDate() + 1);
        if (gone.getFullYear() <= thisYear) {
          Object.assign(b, { BottleState: '0', ShortType: restaurant ? 'Restaurant' : rnd() < 0.06 ? 'Gifted' : 'Drank',
            ConsumptionDate: `${gone.getFullYear()}-${pad(gone.getMonth() + 1)}-${pad(gone.getDate())}` });
          if (rnd() < 0.14) notes.push({ iWine, Vintage, Wine, TastingDate: b.ConsumptionDate, Rating: String(86 + Math.floor(rnd() * 11)),
            CScore: (88 + rnd() * 5).toFixed(1).replace('.', ','), CNotes: '12', TastingNotes: rnd() < 0.8 ? 'Cherries, roses and a long, fresh finish.' : '' });
        }
        bottles.push(b);
      }
    }
  }
  return { bottles, purchases, notes };
}
