// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// @title MockPriceFeed
/// @notice Simulates a Chainlink Gold/USD price feed for BSC Testnet
/// @dev On mainnet replace this with real Chainlink AggregatorV3Interface
contract MockPriceFeed {

    int256 private price;
    string public description;
    uint8 public decimals = 8;
    address public owner;

    event PriceUpdated(int256 oldPrice, int256 newPrice, uint256 timestamp);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor(int256 _initialPrice, string memory _description) {
        price = _initialPrice;
        description = _description;
        owner = msg.sender;
    }

    /// @notice Get latest gold price
    function getLatestPrice() external view returns (int256) {
        return price;
    }

    /// @notice Admin updates the price (simulates Chainlink oracle update)
    function setPrice(int256 _newPrice) external onlyOwner {
        require(_newPrice > 0, "Price must be positive");
        emit PriceUpdated(price, _newPrice, block.timestamp);
        price = _newPrice;
    }

    /// @notice Chainlink-compatible interface
    function latestRoundData()
        external
        view
        returns (
            uint80 roundId,
            int256 answer,
            uint256 startedAt,
            uint256 updatedAt,
            uint80 answeredInRound
        )
    {
        return (
            1,
            price,
            block.timestamp,
            block.timestamp,
            1
        );
    }
}
