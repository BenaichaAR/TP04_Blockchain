// Deploys the Voting contract and adds the election options.
// Local run:  npm run node          (terminal 1, keep it open)
//             npm run deploy:local  (terminal 2)

const fs = require("fs");
const { ethers, network } = require("hardhat");

const DURATION_IN_SECONDS = 60 * 60; // the vote stays open 1 hour
const OPTIONS = ["Ahmed", "Sara", "Yacine"];

async function main() {
  const [chair] = await ethers.getSigners();
  console.log(`Network:      ${network.name}`);
  console.log(`Chairperson:  ${chair.address}`);

  // 1. Deploy
  const voting = await ethers.deployContract("Voting", [DURATION_IN_SECONDS]);
  await voting.waitForDeployment();
  const receipt = await voting.deploymentTransaction().wait();

  const address = await voting.getAddress();
  console.log(`Contract:     ${address}`);
  console.log(`Deploy tx:    ${receipt.hash}`);
  console.log(`Block:        ${receipt.blockNumber}`);
  console.log(`Gas used:     ${receipt.gasUsed}`);

  // 2. Add the options
  for (const name of OPTIONS) {
    await (await voting.addOption(name)).wait();
  }
  console.log(`Options:      ${OPTIONS.join(", ")}`);

  // 3. Save the evidence for the report (and for scripts/demo.js)
  const deployment = {
    network: network.name,
    chainId: Number(network.config.chainId ?? (await ethers.provider.getNetwork()).chainId),
    contract: address,
    chairperson: chair.address,
    deployTx: receipt.hash,
    block: receipt.blockNumber,
    gasUsed: receipt.gasUsed.toString(),
    deadline: new Date(Number(await voting.deadline()) * 1000).toISOString(),
    options: OPTIONS,
  };

  fs.mkdirSync("results", { recursive: true });
  const file = `results/deployment-${network.name}.json`;
  fs.writeFileSync(file, JSON.stringify(deployment, null, 2) + "\n");
  console.log(`Saved to ${file}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
