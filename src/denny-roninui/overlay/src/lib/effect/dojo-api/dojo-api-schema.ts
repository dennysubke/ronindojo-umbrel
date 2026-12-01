import { Schema } from "effect";
import { Sha256Hash } from "../schemas.ts";

export const DojoAuthSchema = Schema.Struct({
  authorizations: Schema.Struct({
    access_token: Schema.String,
    refresh_token: Schema.String,
  }),
});

export const DojoStatusSchema = Schema.Struct({
  uptime: Schema.String,
  memory: Schema.String,
  blocks: Schema.NullOr(Schema.Finite),
  indexer: Schema.Struct({
    type: Schema.Literals([
      "local_bitcoind",
      "local_indexer",
      "third_party_explorer",
    ]),
    url: Schema.NullOr(Schema.String),
    maxHeight: Schema.NullOr(Schema.Finite),
  }),
});

export type DojoStatus = typeof DojoStatusSchema.Type;

export const DojoPairingSchema = Schema.Struct({
  pairing: Schema.Struct({
    type: Schema.String,
    version: Schema.String,
    apikey: Schema.String,
  }),
  explorer: Schema.Struct({
    type: Schema.String,
    url: Schema.String,
  }),
});

export type DojoPairingPayload = {
  pairing: (typeof DojoPairingSchema.Type)["pairing"] & { url: string };
  explorer: (typeof DojoPairingSchema.Type)["explorer"];
};

export const DojoFeesSchema = Schema.Struct({
  "2": Schema.Finite,
  "4": Schema.Finite,
  "6": Schema.Finite,
  "12": Schema.Finite,
  "24": Schema.Finite,
});

export type DojoFees = typeof DojoFeesSchema.Type;

export const DojoFeeEstimatesSchema = Schema.Struct({
  "0.1": Schema.Finite,
  "0.2": Schema.Finite,
  "0.5": Schema.Finite,
  "0.9": Schema.Finite,
  "0.99": Schema.Finite,
  "0.999": Schema.Finite,
});

export type DojoFeeEstimates = typeof DojoFeeEstimatesSchema.Type;

export const DojoPushTxSchema = Schema.Struct({
  status: Schema.Literal("ok"),
  data: Sha256Hash,
});

export const DojoBlocksRescanSchema = Schema.Struct({
  status: Schema.String,
  fromHeight: Schema.Finite,
  toHeight: Schema.Finite,
});

export const DojoTxInfoSchema = Schema.Struct({
  txid: Sha256Hash,
  size: Schema.Finite,
  vsize: Schema.optionalKey(Schema.Finite),
  version: Schema.Finite,
  locktime: Schema.Finite,
  inputs: Schema.Array(
    Schema.Struct({
      n: Schema.Finite,
      seq: Schema.Finite,
      outpoint: Schema.optional(
        Schema.Struct({
          txid: Sha256Hash,
          vout: Schema.Finite,
          value: Schema.Finite,
          scriptpubkey: Schema.String,
        }),
      ),
      sig: Schema.optionalKey(Schema.String),
      witness: Schema.optional(Schema.Array(Schema.String)),
    }),
  ),
  outputs: Schema.Array(
    Schema.Struct({
      n: Schema.Finite,
      value: Schema.Finite,
      scriptpubkey: Schema.String,
      type: Schema.String,
      address: Schema.optional(Schema.String),
    }),
  ),
  created: Schema.optional(Schema.Finite),
  block: Schema.optional(
    Schema.Struct({
      height: Schema.Finite,
      hash: Sha256Hash,
      time: Schema.Finite,
    }),
  ),
  fees: Schema.Finite,
  feerate: Schema.optionalKey(Schema.Finite),
  vfeerate: Schema.optionalKey(Schema.Finite),
});

export const DojoAddressInfoSchema = Schema.Union([
  Schema.Struct({
    address: Schema.String,
    tracked: Schema.Literal(false),
    type: Schema.Literal("untracked"),
    balance: Schema.Finite,
    xpub: Schema.Null,
    path: Schema.Null,
    segwit: Schema.Null,
    n_tx: Schema.Finite,
    txids: Schema.Array(Schema.Void),
    utxo: Schema.Array(Schema.Void),
  }),
  Schema.Struct({
    address: Schema.String,
    tracked: Schema.Literal(true),
    type: Schema.Literals(["hd", "loose"]),
    balance: Schema.Finite,
    xpub: Schema.NullOr(Schema.String),
    path: Schema.NullOr(Schema.String),
    segwit: Schema.NullOr(Schema.Boolean),
    n_tx: Schema.Finite,
    txids: Schema.Array(Sha256Hash),
    utxo: Schema.Array(
      Schema.Struct({
        txid: Sha256Hash,
        vout: Schema.Finite,
        amount: Schema.Finite,
      }),
    ),
  }),
]);

export const DojoAddressRescanSchema = Schema.Struct({ status: Schema.String });

export const DojoXpubInfoSchema = Schema.Struct({
  xpub: Schema.String,
  tracked: Schema.Boolean,
  balance: Schema.Finite,
  unused: Schema.Struct({
    external: Schema.Finite,
    internal: Schema.Finite,
  }),
  derived: Schema.Struct({
    external: Schema.Finite,
    internal: Schema.Finite,
  }),
  n_tx: Schema.Finite,
  derivation: Schema.NullOr(Schema.String),
  account: Schema.Finite,
  depth: Schema.Finite,
  created: Schema.String,
});

export const DojoXpubImportSchema = Schema.Struct({
  status: Schema.String,
});

export const DojoXpubImportStatusSchema = Schema.Struct({
  status: Schema.Literal("ok"),
  data: Schema.Union([
    Schema.Struct({
      import_in_progress: Schema.Literal(false),
    }),
    Schema.Struct({
      import_in_progress: Schema.Literal(true),
      status: Schema.Literals(["rescan", "import"]),
      hits: Schema.Finite,
    }),
  ]),
});

export const DojoXpubRescanSchema = Schema.Struct({
  status: Schema.String,
});

export const DojoXpubDeleteSchema = Schema.Struct({
  status: Schema.Literal("ok"),
});

export const DojoApiKeySchema = Schema.Struct({
  apikeyID: Schema.Finite,
  label: Schema.String,
  apikey: Schema.String,
  active: Schema.Boolean,
  createdAt: Schema.String,
  expiresAt: Schema.String,
});

export type DojoApiKey = typeof DojoApiKeySchema.Type;

export const DojoApiKeysSchema = Schema.Array(DojoApiKeySchema);

export const DojoApiKeyMutationSchema = Schema.Struct({
  status: Schema.Literal("ok"),
});

export const DojoWalletSchema = Schema.Struct({
  wallet: Schema.Struct({
    final_balance: Schema.Finite,
  }),
  info: Schema.Struct({
    latest_block: Schema.Struct({
      height: Schema.Finite,
      hash: Schema.String,
      time: Schema.Finite,
    }),
    fees: Schema.Struct({
      "2": Schema.Finite,
      "4": Schema.Finite,
      "6": Schema.Finite,
      "12": Schema.Finite,
      "24": Schema.Finite,
    }),
  }),
  addresses: Schema.Array(
    Schema.Struct({
      address: Schema.String,
      pubkey: Schema.optional(Schema.NullOr(Schema.String)),
      final_balance: Schema.Finite,
      account_index: Schema.optional(Schema.NullOr(Schema.Finite)),
      change_index: Schema.optional(Schema.NullOr(Schema.Finite)),
      n_tx: Schema.optional(Schema.NullOr(Schema.Finite)),
    }),
  ),
  txs: Schema.Array(
    Schema.Struct({
      block_height: Schema.optional(Schema.NullOr(Schema.Finite)),
      hash: Schema.String,
      version: Schema.Finite,
      locktime: Schema.Finite,
      result: Schema.optional(Schema.NullOr(Schema.Finite)),
      balance: Schema.Finite,
      time: Schema.Finite,
      inputs: Schema.Array(
        Schema.Struct({
          vin: Schema.Finite,
          prev_out: Schema.Struct({
            txid: Schema.String,
            vout: Schema.Finite,
            value: Schema.Finite,
            xpub: Schema.optional(
              Schema.NullOr(
                Schema.Struct({
                  m: Schema.String,
                  path: Schema.String,
                }),
              ),
            ),
            addr: Schema.optional(Schema.NullOr(Schema.String)),
            pubkey: Schema.optional(Schema.NullOr(Schema.String)),
          }),
          sequence: Schema.Finite,
        }),
      ),
      out: Schema.Array(
        Schema.Struct({
          n: Schema.Finite,
          value: Schema.Finite,
          addr: Schema.optional(Schema.NullOr(Schema.String)),
          pubkey: Schema.optional(Schema.NullOr(Schema.String)),
          xpub: Schema.optional(
            Schema.NullOr(
              Schema.Struct({
                m: Schema.String,
                path: Schema.String,
              }),
            ),
          ),
        }),
      ),
    }),
  ),
  unspent_outputs: Schema.Array(
    Schema.Struct({
      tx_hash: Schema.String,
      tx_output_n: Schema.Finite,
      tx_version: Schema.Finite,
      tx_locktime: Schema.Finite,
      value: Schema.Finite,
      script: Schema.String,
      addr: Schema.String,
      pubkey: Schema.optional(Schema.NullOr(Schema.String)),
      confirmations: Schema.Finite,
      xpub: Schema.optional(
        Schema.NullOr(
          Schema.Struct({
            m: Schema.String,
            path: Schema.String,
          }),
        ),
      ),
    }),
  ),
});

export const DojoErrorSchema = Schema.Struct({
  status: Schema.Literal("error"),
  error: Schema.String,
});
