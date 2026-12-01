import { GlideClient, PubSubMsg } from "@valkey/valkey-glide";

const valkey = await GlideClient.createClient({
  addresses: [{
    host: process.env.VALKEY_HOST!,
    port: 6379,
  }],
});

const callback = (message: PubSubMsg) => {
  console.log(message.channel);
  console.log(message.message);
};

const subscriber = await GlideClient.createClient({
  addresses: [{ host: "valkey", port: 6379}],
  pubsubSubscriptions: {
      channelsAndPatterns: {},
      callback,
      context: null,
  }
})

await subscriber.subscribe(
  new Set(["notifications"]),
  5000,
);

const publisher = await GlideClient.createClient({
  addresses: [{ host: "valkey", port: 6379}],
  });

  await publisher.publish(
    "hello",
    "notifications",
  );
