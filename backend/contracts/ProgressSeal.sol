// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, ebool, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title ProgressSeal — Privacy-preserving progress tracker using Zama FHEVM
/// @notice Single-contract implementation following Zama's FHE usage patterns and frontend decryption flow
/// @dev Uses FHEVM for encrypted score comparison and progress tracking
contract ProgressSeal is ZamaEthereumConfig {
    /// @dev Encrypted latest score per user
    mapping(address => euint32) private _lastScore;

    /// @dev Encrypted number of progress events per user (monotonic)
    mapping(address => euint32) private _progressCount;

    /// @dev Encrypted boolean (0/1) indicating if the latest submission was an improvement
    mapping(address => euint32) private _lastWasImprovement;

    event Submitted(address indexed user);

    /// @notice Submit a new encrypted score. Contract compares with previous score under FHE.
    /// @param encryptedScore input encrypted score
    /// @param inputProof input proof produced by frontend encrypt()
    function submitScore(
        externalEuint32 encryptedScore,
        bytes calldata inputProof
    ) external {
        euint32 current = FHE.fromExternal(encryptedScore, inputProof);

        // Read previous values (default 0 if first time)
        euint32 previous = _lastScore[msg.sender];
        euint32 progressCount = _progressCount[msg.sender];

        // Compute improvement condition: current > previous
        ebool isImprovement = FHE.gt(current, previous);

        // Update last score unconditionally to current
        _lastScore[msg.sender] = current;

        // Update progressCount if improvement else keep
        euint32 increment = FHE.select(isImprovement, FHE.asEuint32(1), FHE.asEuint32(0));
        euint32 nextProgress = FHE.add(progressCount, increment);
        _progressCount[msg.sender] = nextProgress;

        // Store lastWasImprovement as 1 or 0
        euint32 lastWasImprovement = FHE.select(
            isImprovement,
            FHE.asEuint32(1),
            FHE.asEuint32(0)
        );
        _lastWasImprovement[msg.sender] = lastWasImprovement;

        // Authorization: follow template's pattern to allow contract and caller
        FHE.allowThis(_lastScore[msg.sender]);
        FHE.allow(_lastScore[msg.sender], msg.sender);

        FHE.allowThis(_progressCount[msg.sender]);
        FHE.allow(_progressCount[msg.sender], msg.sender);

        FHE.allowThis(_lastWasImprovement[msg.sender]);
        FHE.allow(_lastWasImprovement[msg.sender], msg.sender);

        emit Submitted(msg.sender);
    }

    /// @notice Get caller's encrypted last score
    function getMyLastScore() external view returns (euint32) {
        return _lastScore[msg.sender];
    }

    /// @notice Get caller's encrypted total progress count
    function getMyProgressCount() external view returns (euint32) {
        return _progressCount[msg.sender];
    }

    /// @notice Get caller's encrypted last improvement flag (1 if improved, else 0)
    function getMyLastImprovement() external view returns (euint32) {
        return _lastWasImprovement[msg.sender];
    }
}


