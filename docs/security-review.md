# Security review — `Voting.sol`

Three things that could go wrong, how the current design handles them (or not),
and what a fix would look like.

---

## 1. Chairperson abuse (too much power in one address)

**What could go wrong**

The chairperson is the only one who decides who may vote and which options exist. A dishonest
chairperson could:

- register addresses they control (fake voters) and vote with all of them;
- refuse to register voters who would vote against their favourite option;
- add a new option in the middle of the vote, after some people have already voted.

**What the design handles**

- The chairperson **cannot** change a vote, edit a vote count, remove a voter, vote for someone
  else, or move the deadline. None of these functions exist.
- Every registration emits a public `VoterRegistered` event, so anyone can audit the voter list
  and spot unknown addresses.
- After the deadline, `addOption` and `registerVoter` are blocked by `beforeDeadline`.

**What it does not handle**

- Nothing stops fake voters: the contract trusts the chairperson to register only real people.
- Options can be added while voting is already running.

**Possible fixes**

- Split the election into two phases: a *setup* phase (add options, register voters) and a
  *voting* phase where the list is frozen.
- Replace the single chairperson with several admins (OpenZeppelin `AccessControl`) or a
  multisig wallet, so one person cannot act alone.

---

## 2. Votes are public: front-running and strategic voting

**What could go wrong**

Everything on a public blockchain can be read by anyone, including transactions that are
still waiting in the mempool.

- Anyone can call `getResults()` or read the `Voted` events at any time and see the live tally.
  Voters who wait until the end can vote strategically ("my option is losing, I'll vote for
  the second best").
- A vote is visible in the mempool *before* it is included in a block (front-running). Others
  can react to it before it counts.
- Since each vote is linked to an address, a voter can **prove** how they voted. This makes
  vote buying and pressure on voters possible.
- A vote sent a few seconds before the deadline may be included in a block after it and get
  rejected with `DeadlinePassed`. The deadline uses `block.timestamp`, which validators set,
  so it is only accurate to about one block time (~12 s on Ethereum).

**What the design handles**

- One vote per address and no way to change it (`AlreadyVoted`), so a voter cannot be pushed
  into changing their vote after it is cast.
- Late votes are rejected in a clear way.

**What it does not handle**

- Vote privacy. The current design is fully transparent on purpose (the TP asks that anyone can
  read the results), but this means votes are not secret.

**Possible fixes**

- **Commit–reveal**: voters first send `hash(option, secret)`, then reveal after the deadline.
  Nobody sees the tally during the vote.
- **Homomorphic encryption**: votes stay encrypted and only the total is decrypted (this is TP5).

---

## 3. Denial of service from loops (gas grows with the number of options)

**What could go wrong**

`winner()` loops over every option, and `closeVoting()` calls `winner()`. The more options,
the more gas `closeVoting()` costs. If the list became huge, the call would exceed the
block gas limit and the vote could **never be closed**.

**Measured** (`npm run gas:options`, see `results/gas-by-options.md`):

| Options | `vote()` gas | `closeVoting()` gas |
|---:|---:|---:|
| 3 | 74,657 | 63,176 |
| 5 | 74,657 | 68,150 |
| 10 | 74,657 | 80,585 |
| 15 | 74,657 | 93,020 |
| 20 | 74,657 | 105,455 |

Each extra option adds about **2,487 gas** to `closeVoting()`. With a block gas limit of
60,000,000 (our Hardhat network), the limit would be reached at about **24,000 options**.

**What the design handles**

- `vote()` has **no loop**: it costs the same 74,657 gas with 3 or 20 options. Voters can
  never be blocked, whatever the number of options.
- Only the chairperson can add options, so an outsider cannot fill the list.
- Adding 24,000 options would cost the chairperson far more gas than any real election
  needs, so the risk is low in practice.

**What it does not handle**

- There is no maximum number of options.

**Possible fixes**

- Add a limit, for example `uint256 constant MAX_OPTIONS = 20;` checked in `addOption`.
- Or keep track of the current leader inside `vote()` so `winner()` does not need a loop.

---

## Other notes

| Topic | Status |
|---|---|
| Integer overflow | Safe: Solidity ^0.8 checks arithmetic automatically. |
| Reentrancy | Not possible: the contract never sends ETH or calls other contracts. |
| Ties | The option added first wins. The chairperson chooses the order, which is a small bias. |
| Nobody voted | `winner()` returns `("", 0)` instead of failing. |

## Summary

| Risk | Impact | Handled by the design? | Fix |
|---|---|---|---|
| Chairperson abuse | High: can register fake voters | Partly: votes and counts cannot be edited, all registrations are public | Setup/voting phases, multisig or `AccessControl` |
| Public votes / front-running | Medium: strategic voting, vote buying | No: transparent by design | Commit–reveal or homomorphic encryption (TP5) |
| DoS from loops | Low: needs ~24,000 options | Partly: `vote()` is constant-cost | `MAX_OPTIONS` cap or track the leader in `vote()` |
