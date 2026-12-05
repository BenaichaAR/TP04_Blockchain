// Plays a small election on the contract deployed by scripts/deploy.js.
// Run after deploying:  npm run demo:local

const fs = require("fs");
const { ethers, network } = require("hardhat");

async function main() {
  const { contract } = JSON.parse(fs.readFileSync(`results/deployment-${network.name}.json`));
  const voting = await ethers.getContractAt("Voting", contract);
  const [, alice, bob, carol, stranger] = await ethers.getSigners();

  console.log(`Using Voting at ${contract}\n`);

  // 1. The chairperson registers three voters
  for (const voter of [alice, bob, carol]) {
    await (await voting.registerVoter(voter.address)).wait();
    console.log(`Registered  ${voter.address}`);
  }

  // 2. They vote
  const votes = [
    [alice, 1],
    [bob, 1],
    [carol, 0],
  ];
  for (const [voter, optionId] of votes) {
    const receipt = await (await voting.connect(voter).vote(optionId)).wait();
    console.log(`Voted       ${voter.address} -> option ${optionId}   (tx ${receipt.hash})`);
  }

  // 3. Two cheating attempts, both must fail
  console.log("");
  await tryAction("Alice votes twice", () => voting.connect(alice).vote(0));
  await tryAction("Stranger votes", () => voting.connect(stranger).vote(0));

  // 4. Results (free reads)
  console.log("\nResults:");
  for (const option of await voting.getResults()) {
    console.log(`  ${option.name.padEnd(8)} ${option.voteCount}`);
  }
  const [winnerName, winnerVotes] = await voting.winner();
  console.log(`Winner: ${winnerName} (${winnerVotes} votes)`);
}

async function tryAction(label, action) {
  try {
    await (await action()).wait();
    console.log(`${label}: accepted (unexpected!)`);
  } catch (error) {
    const customError = error.message.match(/custom error '(\w+)/);
    console.log(`${label}: rejected -> ${customError ? customError[1] : error.message}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
