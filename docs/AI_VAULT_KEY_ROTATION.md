# AI Vault Key Rotation

## Production requirement
Set `AI_VAULT_MASTER_KEY` before process start. Server calls `assertAiVaultReadyForProduction()` and **will not listen** if missing.

Preferred format: 64 hex characters (32 bytes). Other strings are SHA-256-derived.

## Rotation (v1 — offline re-encrypt)
1. Take a maintenance window (or dual-write window in a future release).
2. Export encrypted rows from AI connection tables.
3. Decrypt with the **old** key offline.
4. Set the **new** `AI_VAULT_MASTER_KEY` in Render.
5. Re-encrypt secrets with the new key and UPDATE rows.
6. Restart API instances.
7. Destroy offline plaintext.

There is **no** automatic dual-key read in v1 — do not rotate live without the offline procedure.
