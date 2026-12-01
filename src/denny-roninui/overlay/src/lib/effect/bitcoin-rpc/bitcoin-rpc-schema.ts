import { Schema } from "effect";

const Sha256Hash = Schema.String.check(Schema.isPattern(/^[a-f0-9]{64}$/));

export const TxInput = Schema.Union([
  Schema.Struct({
    coinbase: Schema.String,
    sequence: Schema.Finite,
  }),
  Schema.Struct({
    txid: Schema.String,
    vout: Schema.Finite,
    sequence: Schema.Finite,
    scriptSig: Schema.Struct({
      asm: Schema.String,
      hex: Schema.String,
    }),
  }),
]);

export const TxOutput = Schema.Struct({
  value: Schema.Finite,
  n: Schema.Finite,
  scriptPubKey: Schema.Struct({
    asm: Schema.String,
    desc: Schema.String,
    hex: Schema.String,
    address: Schema.optionalKey(Schema.String),
    type: Schema.String,
  }),
});

export const Transaction = Schema.Struct({
  txid: Schema.String,
  hash: Schema.String,
  size: Schema.Finite,
  vsize: Schema.Finite,
  weight: Schema.Finite,
  version: Schema.Finite,
  locktime: Schema.Finite,
  vin: Schema.Array(TxInput),
  vout: Schema.Array(TxOutput),
  blockhash: Schema.optionalKey(Schema.String),
  confirmations: Schema.optionalKey(Schema.Finite),
  blocktime: Schema.optionalKey(Schema.Finite),
  hex: Schema.String,
});

export const GetBlock = Schema.Struct({
  hash: Schema.String,
  height: Schema.Finite,
  time: Schema.Finite,
  previousblockhash: Schema.optionalKey(Schema.String),
  nextblockhash: Schema.optionalKey(Schema.String),
  tx: Schema.Array(Transaction),
});

export const GetTxOut = Schema.Struct({
  bestblock: Schema.String,
  confirmations: Schema.Finite,
  value: Schema.Finite,
  scriptPubKey: Schema.Struct({
    asm: Schema.String,
    desc: Schema.String,
    hex: Schema.String,
    address: Schema.optionalKey(Schema.String),
    type: Schema.String,
  }),
  coinbase: Schema.Boolean,
});

export const GetBlockHeader = Schema.Struct({
  hash: Sha256Hash,
  confirmations: Schema.Finite,
  height: Schema.Finite,
  version: Schema.Finite,
  versionHex: Schema.String,
  merkleroot: Schema.String,
  time: Schema.Finite,
  mediantime: Schema.Finite,
  nonce: Schema.Finite,
  bits: Schema.String,
  difficulty: Schema.Finite,
  chainwork: Schema.String,
  nTx: Schema.Finite,
  previousblockhash: Schema.optionalKey(Sha256Hash),
  nextblockhash: Schema.optionalKey(Sha256Hash),
});

export type GetBlockHeader = typeof GetBlockHeader.Type;

export const GetNetworkInfo = Schema.Struct({
  version: Schema.Finite,
  subversion: Schema.String,
  localaddresses: Schema.optionalKey(
    Schema.Array(
      Schema.Struct({ address: Schema.String, port: Schema.Finite }),
    ),
  ),
});

export const GetMempoolInfo = Schema.Struct({
  loaded: Schema.Boolean, // True if the mempool is fully loaded
  size: Schema.Finite, // Current tx count
  usage: Schema.Finite, // Total memory usage for the mempool
  maxmempool: Schema.Finite, // Maximum memory usage for the mempool
});

export type GetMempoolInfo = typeof GetMempoolInfo.Type;

export const GetBlockCount = Schema.Finite;

export const GetBlockchainInfo = Schema.Struct({
  chain: Schema.String,
  blocks: Schema.Finite,
  headers: Schema.Finite,
  bestblockhash: Sha256Hash,
  verificationprogress: Schema.Finite,
  initialblockdownload: Schema.Boolean,
  pruned: Schema.Boolean,
  size_on_disk: Schema.Finite,
});

export type GetBlockchainInfo = typeof GetBlockchainInfo.Type;

export const DecodeScript = Schema.Struct({
  asm: Schema.String,
  type: Schema.String,
  desc: Schema.String,
  address: Schema.optionalKey(Schema.String),
});

export const GetZmqNotifications = Schema.Array(
  Schema.Struct({
    type: Schema.String,
    address: Schema.String,
    hwm: Schema.Finite,
  }),
);

const RpcSuccessResponse = <T extends Schema.Constraint>(result: T) =>
  Schema.Struct({
    jsonrpc: Schema.Literal("2.0"),
    id: Schema.String,
    result: result,
  });

const RpcErrorResponse = Schema.Struct({
  jsonrpc: Schema.Literal("2.0"),
  id: Schema.String,
  error: Schema.Struct({
    code: Schema.Finite,
    message: Schema.String,
    data: Schema.optional(Schema.Unknown),
  }),
});

export const RpcResponseSchema = <T extends Schema.Constraint>(result: T) =>
  Schema.Union([RpcSuccessResponse(result), RpcErrorResponse]);

export const isRpcErrorResponse = Schema.is(RpcErrorResponse);
