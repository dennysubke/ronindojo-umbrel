import {
  Arbitrary,
  Config,
  Context,
  Data,
  Effect,
  Array as EffectArray,
  Layer,
  Random,
  Schema,
} from "effect";
import {
  FetchHttpClient,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";
import { ConfigService } from "@/lib/effect/config.server";
import {
  DecodeScript,
  GetBlock,
  GetBlockCount,
  GetBlockchainInfo,
  GetBlockHeader,
  GetMempoolInfo,
  GetNetworkInfo,
  GetTxOut,
  GetZmqNotifications,
  isRpcErrorResponse,
  RpcResponseSchema,
  Transaction,
} from "./bitcoin-rpc-schema";

export class BitcoinRpcError extends Data.TaggedError("BitcoinRpcError")<{
  message: string;
}> {}

type RpcBatchRequest = {
  jsonrpc: "2.0";
  id: number | string;
  method: string;
  params?: unknown[] | Record<string, unknown>;
}[];

const handleResponse = <S extends Schema.Constraint>(schema: S) =>
  Effect.flatMap((response: HttpClientResponse.HttpClientResponse) =>
    HttpClientResponse.schemaBodyJson(RpcResponseSchema(schema))(response).pipe(
      Effect.flatMap((rpcResponse) =>
        isRpcErrorResponse(rpcResponse)
          ? Effect.fail(
              new BitcoinRpcError({ message: rpcResponse.error.message }),
            )
          : "result" in rpcResponse
            ? Effect.succeed(rpcResponse.result)
            : Effect.fail(
                new BitcoinRpcError({ message: "Missing RPC result" }),
              ),
      ),
    ),
  );

export class BitcoinRpcClient extends Context.Service<BitcoinRpcClient>()(
  "BitcoinRpcClient",
  {
    make: Effect.gen(function* () {
      const { host, port, user, password } = yield* Config.all({
        host: Config.String("BITCOIND_RPC_HOST"),
        port: Config.Number("BITCOIND_RPC_PORT"),
        user: Config.Redacted("BITCOIND_RPC_USER"),
        password: Config.Redacted("BITCOIND_RPC_PASSWORD"),
      });
      const BITCOIND_RPC_TIMEOUT = "30 seconds";

      const client = (yield* HttpClient.HttpClient).pipe(
        HttpClient.mapRequest(HttpClientRequest.basicAuth(user, password)),
      );

      const baseUrl = new URL(`http://${host}:${port}/`);

      const createRequest = Effect.fnUntraced(function* (
        method: string,
        params?: unknown[] | Record<string, unknown>,
      ) {
        const id = yield* Random.nextInt;

        return yield* HttpClientRequest.post(baseUrl).pipe(
          HttpClientRequest.bodyJson({
            jsonrpc: "2.0",
            id: id.toString(),
            method,
            params,
          }),
        );
      });

      const executeWithTimeout = (
        request: HttpClientRequest.HttpClientRequest,
      ) => client.execute(request).pipe(Effect.timeout(BITCOIND_RPC_TIMEOUT));

      const makeRequest = <S extends Schema.Constraint>({
        method,
        params,
        schema,
      }: {
        method: string;
        params?: unknown[] | Record<string, unknown>;
        schema: S;
      }) =>
        createRequest(method, params).pipe(
          Effect.flatMap(executeWithTimeout),
          handleResponse(schema),
        );

      return {
        batch: (requests: RpcBatchRequest) =>
          HttpClientRequest.post(baseUrl).pipe(
            HttpClientRequest.bodyJson(requests),
            Effect.flatMap(executeWithTimeout),
            Effect.flatMap(
              HttpClientResponse.schemaBodyJson(
                Schema.Array(RpcResponseSchema(Schema.Unknown)),
              ),
            ),
          ),
        getzmqnotifications: makeRequest({
          method: "getzmqnotifications",
          schema: GetZmqNotifications,
        }),
        getblockcount: makeRequest({
          method: "getblockcount",
          schema: GetBlockCount,
        }),
        getblockchaininfo: makeRequest({
          method: "getblockchaininfo",
          schema: GetBlockchainInfo,
        }),
        getnetworkinfo: makeRequest({
          method: "getnetworkinfo",
          schema: GetNetworkInfo,
        }),
        getmempoolinfo: makeRequest({
          method: "getmempoolinfo",
          schema: GetMempoolInfo,
        }),
        getrawmempool: (verbose?: boolean) =>
          makeRequest({
            method: "getrawmempool",
            params: { verbose },
            schema: Schema.Array(Schema.String),
          }),
        getblock: (blockhash: string) =>
          makeRequest({
            method: "getblock",
            params: {
              blockhash,
              verbosity: 2,
            },
            schema: GetBlock,
          }),
        getblockhash: (height: number) =>
          makeRequest({
            method: "getblockhash",
            params: { height },
            schema: Schema.String,
          }),
        getbestblockhash: makeRequest({
          method: "getbestblockhash",
          schema: Schema.String,
        }),
        getblockheader: (blockhash: string) =>
          makeRequest({
            method: "getblockheader",
            params: { blockhash, verbose: true },
            schema: GetBlockHeader,
          }),
        getrawtransaction: (txid: string) =>
          makeRequest({
            method: "getrawtransaction",
            params: { txid, verbosity: 1 },
            schema: Transaction,
          }),
        getrawtransactionhex: (txid: string) =>
          makeRequest({
            method: "getrawtransaction",
            params: { txid, verbosity: 0 },
            schema: Schema.String,
          }),
        gettxout: (params: {
          txid: string;
          n: number;
          include_mempool?: boolean;
        }) =>
          makeRequest({
            method: "gettxout",
            params,
            schema: Schema.NullOr(GetTxOut),
          }),
        sendrawtransaction: (rawTx: string) =>
          makeRequest({
            method: "sendrawtransaction",
            params: { hexstring: rawTx },
            schema: Schema.String,
          }),
        decodescript: (script: string) =>
          makeRequest({
            method: "decodescript",
            params: { hexstring: script },
            schema: DecodeScript,
          }),
      } as const;
    }),
  },
) {}

const sample = <A>(arbitrary: Arbitrary.Arbitrary<A>) =>
  Arbitrary.sampleEffect(arbitrary, { count: 1 }).pipe(
    Effect.flatMap((values) =>
      EffectArray.matchLeft(values, {
        onEmpty: () => Effect.die(new Error("Mock RPC sample was empty")),
        onNonEmpty: (value) => Effect.succeed(value),
      }),
    ),
    Effect.orDie,
  );

const transactionArbitrary = Arbitrary.schema(Transaction);
const txOutSrbitrary = Arbitrary.schema(GetTxOut);
const blockArbitrary = Arbitrary.schema(GetBlock);
const blockHeaderArbitrary = Arbitrary.schema(GetBlockHeader);
const blockchainInfoArbitrary = Arbitrary.schema(GetBlockchainInfo);
const mempoolInfoArbitrary = Arbitrary.schema(GetMempoolInfo);
const networkInfoArbitrary = Arbitrary.schema(GetNetworkInfo);
const zmqNotificationsArbitrary = Arbitrary.schema(GetZmqNotifications);
const rawMempoolArbitrary = Arbitrary.schema(Schema.Array(Schema.String));
const batchResponseArbitrary = Arbitrary.schema(
  Schema.Array(RpcResponseSchema(Schema.Unknown)),
);
const decodeScriptArbitrary = Arbitrary.schema(DecodeScript);

const BitcoinRpcClientTest = Layer.succeed(BitcoinRpcClient, {
  batch: () => sample(batchResponseArbitrary),
  getzmqnotifications: sample(zmqNotificationsArbitrary),
  getblockcount: Effect.succeed(0),
  getblockchaininfo: sample(blockchainInfoArbitrary),
  getnetworkinfo: sample(networkInfoArbitrary),
  getmempoolinfo: sample(mempoolInfoArbitrary),
  getrawmempool: () => sample(rawMempoolArbitrary),
  getblock: () => sample(blockArbitrary),
  getblockhash: () => Effect.succeed("blockhash"),
  getbestblockhash: Effect.succeed("bestblockhash"),
  getblockheader: () => sample(blockHeaderArbitrary),
  getrawtransaction: () => sample(transactionArbitrary),
  getrawtransactionhex: () => Effect.succeed("hex"),
  gettxout: () => sample(txOutSrbitrary),
  sendrawtransaction: () => Effect.succeed("txid"),
  decodescript: () => sample(decodeScriptArbitrary),
});

const BitcoinRpcClientLive = Layer.effect(
  BitcoinRpcClient,
  BitcoinRpcClient.make,
).pipe(Layer.provide(FetchHttpClient.layer));

export const BitcoinRpc = Layer.unwrap(
  ConfigService.pipe(
    Effect.map(({ USE_REAL_DATA }) =>
      USE_REAL_DATA ? BitcoinRpcClientLive : BitcoinRpcClientTest,
    ),
  ),
);
