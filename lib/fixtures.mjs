export const vendors = [
  // window is the look-back window; target is how many days of stock to
  // carry (bigger -> bigger orders); credit discounts on-hand stock 0..1.
  { vendor: "The Columbus Dist. Co.", day: "DAILY", window: 14, target: 10, credit: 0.80 },
  { vendor: "Coca Cola Consolidated", day: "TUESDAY", window: 14, target: 21, credit: 0.80 },
  { vendor: "G & J Pepsi Co", day: "DAILY", window: 14, target: 14, credit: 0.80 },
  { vendor: "Heidelberg Distributing Company", day: "THURSDAY", window: 14, target: 14, credit: 0.80 },
  { vendor: "7 UP", day: "MONDAY", window: 14, target: 21, credit: 0.80 },
];

export const catalog = [
  // --- The Columbus Dist. Co. ---
  { scan: "018200250026", vendor: "The Columbus Dist. Co.", sku: "008458", description: "Natural Light 25oz can", department: "BEER & WINE", qty: 15 },
  { scan: "018200250118", vendor: "The Columbus Dist. Co.", sku: "009858", description: "King cobra 24oz Can", department: "BEER & WINE", qty: 12 },
  { scan: "018200250149", vendor: "The Columbus Dist. Co.", sku: "000682", description: "Ritas Lime 25oz can", department: "BEER & WINE", qty: 12 },
  { scan: "018200229831", vendor: "The Columbus Dist. Co.", sku: "002359", description: "Bud Ice 3pk 25oz cans", department: "BEER & WINE", qty: 5 },
  { scan: "018200200977", vendor: "The Columbus Dist. Co.", sku: "008659", description: "Natty Daddy 3pk 25oz cans", department: "BEER & WINE", qty: 5 },
  { scan: "018200250040", vendor: "The Columbus Dist. Co.", sku: "007858", description: "Busch Light 25oz can", department: "BEER & WINE", qty: 15 },
  { scan: "018200000430", vendor: "The Columbus Dist. Co.", sku: "008454", description: "Natural Light 6pk 16oz cans", department: "BEER & WINE", qty: 4 },
  { scan: "816751022105", vendor: "The Columbus Dist. Co.", sku: "000789", description: "Cutwater Mango Margarita 4pk cans", department: "BEER & WINE", qty: 6 },
  { scan: "018200201288", vendor: "The Columbus Dist. Co.", sku: "000557", description: "Budweiser 12pk 16oz cans", department: "BEER & WINE", qty: 2 },
  { scan: "018200000188", vendor: "The Columbus Dist. Co.", sku: "000557", description: "Budweiser 16oz can", department: "BEER & WINE", qty: null },

  // --- Coca Cola Consolidated ---
  { scan: "070847811169", vendor: "Coca Cola Consolidated", sku: "133129", description: "Monster energy Original 16oz", department: "SOFT DRINKS", qty: 24 },
  { scan: "049000050103", vendor: "Coca Cola Consolidated", sku: "132530", description: "Coca Cola 2ltr btl", department: "SOFT DRINKS", qty: 8 },
  { scan: "049000007640", vendor: "Coca Cola Consolidated", sku: "103029", description: "SPRITE 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "049000000443", vendor: "Coca Cola Consolidated", sku: "119826", description: "Coca Cola 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "049000013856", vendor: "Coca Cola Consolidated", sku: "133115", description: "Coca Cola 15pk 12oz cans", department: "SOFT DRINKS", qty: 2 },
  { scan: "025000058011", vendor: "Coca Cola Consolidated", sku: "115304", description: "Minute Maid Lemonade 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "786162338006", vendor: "Coca Cola Consolidated", sku: "129252", description: "Smart Water 1ltr btl", department: "SOFT DRINKS", qty: 15 },
  { scan: "025000058868", vendor: "Coca Cola Consolidated", sku: "116533", description: "Minute Maid Pink Lemonade 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "049000019162", vendor: "Coca Cola Consolidated", sku: "114756", description: "Fanta Orange 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "049000006346", vendor: "Coca Cola Consolidated", sku: "", description: "Coca Cola 12oz can", department: "SOFT DRINKS", qty: null },

  // --- G & J Pepsi Co ---
  { scan: "012000001314", vendor: "G & J Pepsi Co", sku: "", description: "Mountain Dew 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "012000001291", vendor: "G & J Pepsi Co", sku: "", description: "Pepsi Regular 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "078000082401", vendor: "G & J Pepsi Co", sku: "", description: "Dr.Pepper 20oz btl", department: "SOFT DRINKS", qty: 24 },
  { scan: "012000286193", vendor: "G & J Pepsi Co", sku: "", description: "PureLeaf Sweet Tea 18.5oz btl", department: "SOFT DRINKS", qty: 12 },
  { scan: "052000135176", vendor: "G & J Pepsi Co", sku: "", description: "Gatorade Cool Blue 28oz btl", department: "SOFT DRINKS", qty: 15 },
  { scan: "012000001574", vendor: "G & J Pepsi Co", sku: "", description: "Aquafina 1ltr btl", department: "SOFT DRINKS", qty: 15 },
  { scan: "889392000917", vendor: "G & J Pepsi Co", sku: "", description: "Celsius Grape Rush 12oz can", department: "SOFT DRINKS", qty: 12 },
  { scan: "012000002335", vendor: "G & J Pepsi Co", sku: "", description: "Mountain Dew 2ltr btl", department: "SOFT DRINKS", qty: 8 },
  { scan: "012000029202", vendor: "G & J Pepsi Co", sku: "", description: "Mountain Dew 18pk 12oz cans", department: "SOFT DRINKS", qty: 2 },
  { scan: "012000000850", vendor: "G & J Pepsi Co", sku: "", description: "Mountain Dew 12oz can", department: "SOFT DRINKS", qty: null },

  // --- Heidelberg Distributing Company ---
  { scan: "080660957210", vendor: "Heidelberg Distributing Company", sku: "", description: "Modelo Especial 24oz Can", department: "BEER & WINE", qty: 12 },
  { scan: "080660956831", vendor: "Heidelberg Distributing Company", sku: "", description: "Corona Familiar 32oz btl", department: "BEER & WINE", qty: 12 },
  { scan: "635985010371", vendor: "Heidelberg Distributing Company", sku: "", description: "Mike's Harder Cranberry 16oz Can", department: "BEER & WINE", qty: 24 },
  { scan: "635985260707", vendor: "Heidelberg Distributing Company", sku: "", description: "MXD Margarita 16oz Can", department: "BEER & WINE", qty: 24 },
  { scan: "635985802136", vendor: "Heidelberg Distributing Company", sku: "", description: "White Claw Mango 19.2oz Can", department: "BEER & WINE", qty: 12 },
  { scan: "635985802143", vendor: "Heidelberg Distributing Company", sku: "", description: "White Claw Ruby Grapefruit 19.2oz Can", department: "BEER & WINE", qty: 12 },
  { scan: "080660957159", vendor: "Heidelberg Distributing Company", sku: "", description: "Modelo Especial 12oz 12pk Cans", department: "BEER & WINE", qty: 2 },
  { scan: "635985801986", vendor: "Heidelberg Distributing Company", sku: "", description: "White Claw Black Cherry 19.2oz Can", department: "BEER & WINE", qty: 12 },
  { scan: "635985000433", vendor: "Heidelberg Distributing Company", sku: "", description: "MXD Blue Hawaiian 16oz Can", department: "BEER & WINE", qty: 24 },
  { scan: "080660957968", vendor: "Heidelberg Distributing Company", sku: "", description: "Modelo Chelada Especial 24oz Can", department: "BEER & WINE", qty: 12 },

  // --- 7 UP ---
  { scan: "078000023756", vendor: "7 UP", sku: "", description: "Venom Fruit Punch 16oz can", department: "SOFT DRINKS", qty: 24 },
  { scan: "078000039580", vendor: "7 UP", sku: "", description: "Tahitian Treat $1.49 2ltr btl", department: "SOFT DRINKS", qty: 8 },
  { scan: "078000039573", vendor: "7 UP", sku: "", description: "Sunkist orange PP $1.49 2ltr btl", department: "SOFT DRINKS", qty: 8 },
  { scan: "078000039481", vendor: "7 UP", sku: "", description: "RC cola $1.49 2ltr btl", department: "SOFT DRINKS", qty: 8 },
  { scan: "072350000078", vendor: "7 UP", sku: "", description: "Yohoo Chocolate Drink 11oz can", department: "SOFT DRINKS", qty: 24 },
  { scan: "842595121766", vendor: "7 UP", sku: "", description: "C4 Cosmic Rainbow 16oz can", department: "SOFT DRINKS", qty: 12 },
  { scan: "078000028683", vendor: "7 UP", sku: "", description: "Venom Black Cherry Kiwi 16oz can", department: "SOFT DRINKS", qty: 24 },
  { scan: "842595106596", vendor: "7 UP", sku: "", description: "C4 Frozen Bombsicle 16oz can", department: "SOFT DRINKS", qty: 12 },
  { scan: "078000023763", vendor: "7 UP", sku: "", description: "Venom Mango 16oz can", department: "SOFT DRINKS", qty: 24 },
  { scan: "078000039498", vendor: "7 UP", sku: "", description: "RC Cherry $1.49 2ltr btl", department: "SOFT DRINKS", qty: 8 },
];

// Ratio is the number of singles in one pack.
export const links = [
  { vendor: "The Columbus Dist. Co.", pack: "018200201288", single: "018200000188", ratio: 12 },
  { vendor: "Coca Cola Consolidated", pack: "049000013856", single: "049000006346", ratio: 15 },
  { vendor: "G & J Pepsi Co", pack: "012000029202", single: "012000000850", ratio: 18 },
];
