const { expect } = require("chai");
const { ethers } = require("hardhat");
const { loadFixture, time } = require("@nomicfoundation/hardhat-toolbox/network-helpers");

const ONE_HOUR = 60 * 60;

describe("Voting", function () {
  // Runs once, then every test starts from this same snapshot:
  // a contract with 3 options and 2 registered voters.
  async function deployVotingFixture() {
    const [chair, alice, bob, stranger] = await ethers.getSigners();

    const voting = await ethers.deployContract("Voting", [ONE_HOUR]);
    const deadline = (await time.latest()) + ONE_HOUR;

    await voting.addOption("Ahmed");
    await voting.addOption("Sara");
    await voting.addOption("Yacine");

    await voting.registerVoter(alice.address);
    await voting.registerVoter(bob.address);

    return { voting, deadline, chair, alice, bob, stranger };
  }

  // ------------------------------------------------------------------
  describe("Setup", function () {
    it("sets the chairperson and the deadline", async function () {
      const { voting, deadline, chair } = await loadFixture(deployVotingFixture);

      expect(await voting.chairperson()).to.equal(chair.address);
      expect(await voting.deadline()).to.equal(deadline);
    });

    it("lets the chairperson add options", async function () {
      const { voting } = await loadFixture(deployVotingFixture);

      expect(await voting.optionCount()).to.equal(3);
      const [name, voteCount] = await voting.options(1);
      expect(name).to.equal("Sara");
      expect(voteCount).to.equal(0);
    });

    it("rejects addOption from someone who is not the chairperson", async function () {
      const { voting, alice } = await loadFixture(deployVotingFixture);

      await expect(voting.connect(alice).addOption("Hacker"))
        .to.be.revertedWithCustomError(voting, "NotChairperson");
    });

    it("registers a voter and emits VoterRegistered", async function () {
      const { voting, stranger } = await loadFixture(deployVotingFixture);

      await expect(voting.registerVoter(stranger.address))
        .to.emit(voting, "VoterRegistered")
        .withArgs(stranger.address);
      expect(await voting.isRegistered(stranger.address)).to.equal(true);
    });

    it("rejects registering the same voter twice", async function () {
      const { voting, alice } = await loadFixture(deployVotingFixture);

      await expect(voting.registerVoter(alice.address))
        .to.be.revertedWithCustomError(voting, "AlreadyRegistered");
    });
  });

  // ------------------------------------------------------------------
  describe("Voting", function () {
    it("counts a valid vote and emits Voted", async function () {
      const { voting, alice } = await loadFixture(deployVotingFixture);

      await expect(voting.connect(alice).vote(1))
        .to.emit(voting, "Voted")
        .withArgs(alice.address, 1);

      expect(await voting.hasVoted(alice.address)).to.equal(true);
      const [, voteCount] = await voting.options(1);
      expect(voteCount).to.equal(1);
    });

    it("rejects a double vote", async function () {
      const { voting, alice } = await loadFixture(deployVotingFixture);

      await voting.connect(alice).vote(1);
      await expect(voting.connect(alice).vote(0))
        .to.be.revertedWithCustomError(voting, "AlreadyVoted");
    });

    it("rejects a vote from an unregistered address", async function () {
      const { voting, stranger } = await loadFixture(deployVotingFixture);

      await expect(voting.connect(stranger).vote(0))
        .to.be.revertedWithCustomError(voting, "NotRegistered");
    });

    it("rejects a vote for an option that does not exist", async function () {
      const { voting, alice } = await loadFixture(deployVotingFixture);

      await expect(voting.connect(alice).vote(7))
        .to.be.revertedWithCustomError(voting, "InvalidOption");
    });

    it("rejects a vote after the deadline", async function () {
      const { voting, deadline, alice } = await loadFixture(deployVotingFixture);

      await time.increaseTo(deadline);
      await expect(voting.connect(alice).vote(0))
        .to.be.revertedWithCustomError(voting, "DeadlinePassed");
    });
  });

  // ------------------------------------------------------------------
  describe("Results", function () {
    it("returns all options with their vote counts", async function () {
      const { voting, alice, bob } = await loadFixture(deployVotingFixture);

      await voting.connect(alice).vote(1);
      await voting.connect(bob).vote(1);

      const results = await voting.getResults();
      expect(results.map((o) => o.name)).to.deep.equal(["Ahmed", "Sara", "Yacine"]);
      expect(results.map((o) => o.voteCount)).to.deep.equal([0n, 2n, 0n]);
    });

    it("returns the option with the most votes as winner", async function () {
      const { voting, alice, bob } = await loadFixture(deployVotingFixture);

      await voting.connect(alice).vote(2);
      await voting.connect(bob).vote(2);

      const [name, votes] = await voting.winner();
      expect(name).to.equal("Yacine");
      expect(votes).to.equal(2);
    });

    it("rejects closeVoting before the deadline", async function () {
      const { voting } = await loadFixture(deployVotingFixture);

      await expect(voting.closeVoting())
        .to.be.revertedWithCustomError(voting, "DeadlineNotReached");
    });

    it("closes once after the deadline and emits VotingClosed", async function () {
      const { voting, deadline, alice } = await loadFixture(deployVotingFixture);

      await voting.connect(alice).vote(1);
      await time.increaseTo(deadline);

      await expect(voting.closeVoting())
        .to.emit(voting, "VotingClosed")
        .withArgs("Sara", 1);
      await expect(voting.closeVoting())
        .to.be.revertedWithCustomError(voting, "AlreadyClosed");
    });
  });
});
