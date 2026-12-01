import { GlideClient, TimeUnit } from "@valkey/valkey-glide";

const valkey = await GlideClient.createClient({
  addresses: [{
    host: process.env.VALKEY_HOST!,
    port: 6379,
  }],
});

await valkey.del([
  "product:42:views",
  "session:abc123",
  "user:42:recent",
  "online:42",
  "users:online",
  "products:popular",
  "cache:product:42",
]);

const log = (titre: string, valeur: unknown) =>
  console.log(`\n=== ${titre} ===\n`, valeur);

await valkey.incr("product:42:views");
await valkey.incr("product:42:views");
await valkey.incrBy("product:42:views", 10);

log("1. STRING — compteur de vues", {
  cle: "product:42:views",
  vues: await valkey.get("product:42:views"),
});

await valkey.hset("session:abc123", {
  userId: "42",
  role: "admin",
  cart: "3",
  lastSeen: new Date().toISOString(),
});

await valkey.hset("session:abc123", { cart: "4" });

await valkey.expire("session:abc123", 1800);

log("2. HASH — session utilisateur", {
  unSeulChamp: await valkey.hget("session:abc123", "role"),
  toutLObjet: await valkey.hgetall("session:abc123"),
  ttlSecondes: await valkey.ttl("session:abc123"),
});

for (let i = 1; i <= 25; i++) {
  await valkey.lpush("user:42:recent", [`p${i}`]);
  await valkey.ltrim("user:42:recent", 0, 19);
}

const recents = await valkey.lrange("user:42:recent", 0, 19);

log("3. LIST — 20 derniers produits vus", {
  taille: recents.length,
  duPlusRecentAuPlusAncien: recents,
});

await valkey.lpush("user:42:recent", ["p25"]);
await valkey.ltrim("user:42:recent", 0, 19);
log("3bis. Le doublon que la List ne déduplique pas", {
  deuxPremiers: await valkey.lrange("user:42:recent", 0, 1),
  siOnVeutDesProduitsDistincts:
    "Sorted Set scoré au timestamp : ZADD met à jour le score d'un membre " +
    "existant au lieu de le dupliquer, puis ZREMRANGEBYRANK key 0 -21",
});

await valkey.set("online:42", "1", {
  expiry: { type: TimeUnit.Seconds, count: 300 },
});

await valkey.sadd("users:online", ["42", "77", "91"]);
await valkey.srem("users:online", ["77"]);

log("4. STRING+TTL vs SET — présence", {
  a_heartbeat: {
    estConnecte: (await valkey.exists(["online:42"])) === 1,
    expireDansSecondes: await valkey.ttl("online:42"),
  },
  b_set: {
    user42EstEnLigne: await valkey.sismember("users:online", "42"),
    user77EstEnLigne: await valkey.sismember("users:online", "77"),
    nombreDeConnectes: await valkey.scard("users:online"),
    laListe: [...(await valkey.smembers("users:online"))],
  },
  limiteDuSet:
    "pas de TTL par membre : sans SREM explicite, l'utilisateur reste " +
    "« connecté » indéfiniment. À grande échelle avec des IDs numériques, " +
    "un Bitmap (SETBIT/GETBIT) coûte 1 bit par utilisateur.",
});

await valkey.zincrby("products:popular", 12, "p42");
await valkey.zincrby("products:popular", 37, "p7");
await valkey.zincrby("products:popular", 5, "p19");
await valkey.zincrby("products:popular", 1, "p42");

const top3 = await valkey.zrangeWithScores(
  "products:popular",
  { start: 0, end: 2 },
  { reverse: true },
);

log("5. SORTED SET — classement", {
  top3: top3.map((e) => ({ produit: e.element, vues: e.score })),
  remarque:
    "ZINCRBY pourrait aussi couvrir le besoin n°1. Si l'exercice sépare les " +
    "deux, c'est pour opposer compteur isolé (String) et classement (ZSet).",
});

const fiche = {
  name: "Laptop Air 13",
  variants: [
    { color: "black", price: 1299, stock: 8 },
    { color: "blue", price: 1399, stock: 0 },
  ],
  stock: { quantity: 8, reserved: 2, warehouse: "LYO" },
};

await valkey.set("cache:product:42", JSON.stringify(fiche), {
  expiry: { type: TimeUnit.Seconds, count: 600 },
});

const brut = await valkey.get("cache:product:42");

log("6. STRING JSON + TTL — cache de fiche", {
  ttlSecondes: await valkey.ttl("cache:product:42"),
  ficheRelue: brut ? JSON.parse(brut.toString()) : null,
  alternative:
    "Hash si on veut lire un champ isolé (HGET cache:product:42 price), " +
    "mais seulement pour une fiche plate, sans tableau imbriqué.",
});

console.log("\n--- Synthèse ---");
console.table([
  { besoin: "1. vues produit", structure: "String", commande: "INCR" },
  { besoin: "2. session", structure: "Hash", commande: "HSET + EXPIRE" },
  { besoin: "3. 20 derniers vus", structure: "List", commande: "LPUSH + LTRIM" },
  { besoin: "4. connecté ?", structure: "String+TTL / Set", commande: "EXISTS / SISMEMBER" },
  { besoin: "5. classement", structure: "Sorted Set", commande: "ZINCRBY + ZRANGE rev" },
  { besoin: "6. cache fiche", structure: "String JSON", commande: "SET ... EX" },
]);

valkey.close();