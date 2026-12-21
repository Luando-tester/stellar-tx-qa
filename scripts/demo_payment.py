#!/usr/bin/env python3
"""Create two TESTNET accounts (friendbot), send a real testnet payment with memo,
print the tx hash + expectations so Stellar Tx QA can verify it.
Testnet only. Secret keys are written to ../.testnet-keys.json (gitignored, mode 600)
and never printed."""
import json, os, stat, sys, urllib.request
from stellar_sdk import Keypair, Server, TransactionBuilder, Network, Asset, Memo

HORIZON = "https://horizon-testnet.stellar.org"
AMOUNT = "12.5"
MEMO = "invoice-001"

def friendbot(pub):
    req = urllib.request.Request(f"https://friendbot.stellar.org?addr={pub}", headers={"User-Agent": "Mozilla/5.0 stellar-tx-qa"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status

sender, receiver = Keypair.random(), Keypair.random()
print("funding sender/receiver via friendbot...", file=sys.stderr)
friendbot(sender.public_key); friendbot(receiver.public_key)

server = Server(HORIZON)
account = server.load_account(sender.public_key)
tx = (TransactionBuilder(account, Network.TESTNET_NETWORK_PASSPHRASE, base_fee=100)
      .add_text_memo(MEMO)
      .append_payment_op(receiver.public_key, Asset.native(), AMOUNT)
      .set_timeout(60).build())
tx.sign(sender)
resp = server.submit_transaction(tx)

keys_path = os.path.join(os.path.dirname(__file__), "..", ".testnet-keys.json")
with open(keys_path, "w") as f:
    json.dump({"sender_secret": sender.secret, "receiver_secret": receiver.secret}, f)
os.chmod(keys_path, stat.S_IRUSR | stat.S_IWUSR)

print(json.dumps({
    "network": "testnet", "tx_hash": resp["hash"], "ledger": resp["ledger"],
    "amount": AMOUNT, "asset": "XLM", "memo": MEMO,
    "source": sender.public_key, "destination": receiver.public_key,
    "explorer": f"https://stellar.expert/explorer/testnet/tx/{resp['hash']}",
}, indent=2))
