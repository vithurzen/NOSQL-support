import { MongoClient } from "mongodb";

const client = new MongoClient(process.env.MONGO_URL!);

await client.connect();

const products = client.db("marketplace").collection("products")

// Avant : stock complet (quantity, reserved, warehouse)
console.log("avant", await products.findOne({ _id: "product-1" }));

// La notation pointée ne remplace que le champ visé :
// reserved et warehouse sont conservés.
await products.updateOne(
  { _id: "product-1" },
  { $set: { "stock.quantity": 8 } },
);

const result = await products.findOne({ _id: "product-1" });

console.log("après", result);

await client.close()
