// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title  Multi-option voting for a department election
/// @notice The chairperson adds options and registers voters.
///         Each registered voter votes once before the deadline.
///         Anyone can read the results.
contract Voting {
    // ------------------------------------------------------------------
    // Data
    // ------------------------------------------------------------------

    struct Option {
        string name;
        uint256 voteCount;
    }

    address public chairperson;
    uint256 public deadline; // unix timestamp (seconds)
    bool public closed;

    Option[] public options;
    mapping(address => bool) public isRegistered;
    mapping(address => bool) public hasVoted;

    // ------------------------------------------------------------------
    // Events
    // ------------------------------------------------------------------

    event VoterRegistered(address indexed voter);
    event Voted(address indexed voter, uint256 indexed optionId);
    event VotingClosed(string winnerName, uint256 winnerVotes);

    // ------------------------------------------------------------------
    // Errors
    // ------------------------------------------------------------------

    error NotChairperson();
    error NotRegistered();
    error AlreadyRegistered();
    error AlreadyVoted();
    error InvalidOption();
    error DeadlinePassed();
    error DeadlineNotReached();
    error AlreadyClosed();

    // ------------------------------------------------------------------
    // Modifiers
    // ------------------------------------------------------------------

    modifier onlyChairperson() {
        if (msg.sender != chairperson) revert NotChairperson();
        _;
    }

    modifier beforeDeadline() {
        if (block.timestamp >= deadline) revert DeadlinePassed();
        _;
    }

    // ------------------------------------------------------------------
    // Setup
    // ------------------------------------------------------------------

    /// @param durationInSeconds How long the vote stays open (e.g. 300 = 5 minutes).
    constructor(uint256 durationInSeconds) {
        chairperson = msg.sender;
        deadline = block.timestamp + durationInSeconds;
    }

    function addOption(string calldata name) external onlyChairperson beforeDeadline {
        options.push(Option({name: name, voteCount: 0}));
    }

    function registerVoter(address voter) external onlyChairperson beforeDeadline {
        if (isRegistered[voter]) revert AlreadyRegistered();

        isRegistered[voter] = true;
        emit VoterRegistered(voter);
    }

    // ------------------------------------------------------------------
    // Voting
    // ------------------------------------------------------------------

    function vote(uint256 optionId) external beforeDeadline {
        if (!isRegistered[msg.sender]) revert NotRegistered();
        if (hasVoted[msg.sender]) revert AlreadyVoted();
        if (optionId >= options.length) revert InvalidOption();

        hasVoted[msg.sender] = true;
        options[optionId].voteCount += 1;
        emit Voted(msg.sender, optionId);
    }

    /// @notice Can be called once, after the deadline, to announce the result.
    function closeVoting() external onlyChairperson {
        if (block.timestamp < deadline) revert DeadlineNotReached();
        if (closed) revert AlreadyClosed();

        closed = true;
        (string memory name, uint256 votes) = winner();
        emit VotingClosed(name, votes);
    }

    // ------------------------------------------------------------------
    // Reading results (free, no transaction needed)
    // ------------------------------------------------------------------

    function optionCount() external view returns (uint256) {
        return options.length;
    }

    function getResults() external view returns (Option[] memory) {
        return options;
    }

    /// @notice Option with the most votes. On a tie, the first one wins.
    ///         Returns ("", 0) if nobody has voted yet.
    function winner() public view returns (string memory name, uint256 votes) {
        for (uint256 i = 0; i < options.length; i++) {
            if (options[i].voteCount > votes) {
                votes = options[i].voteCount;
                name = options[i].name;
            }
        }
    }
}
