import { GlideClient, InfBoundary } from "@valkey/valkey-glide";

const valkey = await GlideClient.createClient({
  addresses: [{
    host: process.env.VALKEY_HOST!,
    port: 6379,
  }],
});

await valkey.del(["stream:events"]);

const id1 = await valkey.xadd("stream:events", [
  ["type", "product.updated"],
  ["productId", "product:1"],
]);

const id2 = await valkey.xadd("stream:events", [
  ["type", "product.updated"],
  ["productId", "product:2"],
]);

console.log("IDs générés par le serveur :", {
  id1: id1?.toString(),
  id2: id2?.toString(),
});
console.log("Nombre d'événements (XLEN) :", await valkey.xlen("stream:events"));

const resultat = await valkey.xread({ "stream:events": "0-0" });

console.log("\n=== Résultat brut ===");
console.dir(resultat, { depth: null });

console.log("\n=== Événements ===");

for (const { key, value } of resultat ?? []) {
  for (const [id, champs] of Object.entries(value)) {
    let type = "";
    let productId = "";

    for (const [champ, valeur] of champs) {
      if (champ.toString() === "type") type = valeur.toString();
      if (champ.toString() === "productId") productId = valeur.toString();
    }

    console.log(`${type} ${productId}`);
  }
}

const plage = await valkey.xrange(
  "stream:events",
  InfBoundary.NegativeInfinity,
  InfBoundary.PositiveInfinity,
);

console.log("\n=== XRANGE - à + (même contenu, autre forme) ===");
console.dir(plage, { depth: null });

valkey.close();
