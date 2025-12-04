// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { FHE, euint32, ebool } from "@fhevm/solidity/lib/FHE.sol";
import { SepoliaConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract DrugDiscoveryFHE is SepoliaConfig {
    struct EncryptedCompound {
        uint256 id;
        euint32 encryptedStructure; // Encrypted molecular structure
        euint32 encryptedProperties; // Encrypted molecular properties
        uint256 timestamp;
    }

    struct DecryptedCompound {
        string structure;
        string properties;
        bool isRevealed;
    }

    struct EncryptedDockingResult {
        uint256 compoundId;
        euint32 encryptedAffinityScore; // Encrypted docking score
        uint256 timestamp;
    }

    struct DecryptedDockingResult {
        uint256 compoundId;
        uint32 affinityScore;
        bool isRevealed;
    }

    uint256 public compoundCount;
    mapping(uint256 => EncryptedCompound) public encryptedCompounds;
    mapping(uint256 => DecryptedCompound) public decryptedCompounds;

    mapping(uint256 => EncryptedDockingResult) public encryptedDockings;
    mapping(uint256 => DecryptedDockingResult) public decryptedDockings;

    mapping(uint256 => uint256) private requestToCompoundId;

    event CompoundSubmitted(uint256 indexed id, uint256 timestamp);
    event DockingPerformed(uint256 indexed compoundId, uint256 timestamp);
    event DecryptionRequested(uint256 indexed compoundId);
    event DockingDecrypted(uint256 indexed compoundId);

    modifier onlyOwner(uint256 compoundId) {
        _;
    }

    /// @notice Submit encrypted compound data
    function submitEncryptedCompound(
        euint32 encryptedStructure,
        euint32 encryptedProperties
    ) public {
        compoundCount += 1;
        uint256 newId = compoundCount;

        encryptedCompounds[newId] = EncryptedCompound({
            id: newId,
            encryptedStructure: encryptedStructure,
            encryptedProperties: encryptedProperties,
            timestamp: block.timestamp
        });

        decryptedCompounds[newId] = DecryptedCompound({
            structure: "",
            properties: "",
            isRevealed: false
        });

        emit CompoundSubmitted(newId, block.timestamp);
    }

    /// @notice Submit encrypted docking result for a compound
    function submitEncryptedDocking(
        uint256 compoundId,
        euint32 encryptedAffinityScore
    ) public onlyOwner(compoundId) {
        encryptedDockings[compoundId] = EncryptedDockingResult({
            compoundId: compoundId,
            encryptedAffinityScore: encryptedAffinityScore,
            timestamp: block.timestamp
        });

        decryptedDockings[compoundId] = DecryptedDockingResult({
            compoundId: compoundId,
            affinityScore: 0,
            isRevealed: false
        });

        emit DockingPerformed(compoundId, block.timestamp);
    }

    /// @notice Request decryption of compound and docking
    function requestDecryption(uint256 compoundId) public onlyOwner(compoundId) {
        EncryptedCompound storage comp = encryptedCompounds[compoundId];
        EncryptedDockingResult storage dock = encryptedDockings[compoundId];

        bytes32[] memory ciphertexts = new bytes32[](3);
        ciphertexts[0] = FHE.toBytes32(comp.encryptedStructure);
        ciphertexts[1] = FHE.toBytes32(comp.encryptedProperties);
        ciphertexts[2] = FHE.toBytes32(dock.encryptedAffinityScore);

        uint256 reqId = FHE.requestDecryption(ciphertexts, this.decryptCallback.selector);
        requestToCompoundId[reqId] = compoundId;

        emit DecryptionRequested(compoundId);
    }

    /// @notice Callback for decrypted data
    function decryptCallback(
        uint256 requestId,
        bytes memory cleartexts,
        bytes memory proof
    ) public {
        uint256 compoundId = requestToCompoundId[requestId];
        require(compoundId != 0, "Invalid request");

        FHE.checkSignatures(requestId, cleartexts, proof);

        string[] memory decoded = abi.decode(cleartexts, (string[]));

        DecryptedCompound storage dComp = decryptedCompounds[compoundId];
        DecryptedDockingResult storage dDock = decryptedDockings[compoundId];

        dComp.structure = decoded[0];
        dComp.properties = decoded[1];
        dComp.isRevealed = true;

        dDock.affinityScore = stringToUint32(decoded[2]);
        dDock.isRevealed = true;

        emit DockingDecrypted(compoundId);
    }

    /// @notice Helper to convert string to uint32
    function stringToUint32(string memory s) internal pure returns (uint32) {
        bytes memory b = bytes(s);
        uint32 result = 0;
        for (uint i = 0; i < b.length; i++) {
            if (b[i] >= 0x30 && b[i] <= 0x39) {
                result = result * 10 + (uint32(uint8(b[i])) - 48);
            }
        }
        return result;
    }

    /// @notice Get decrypted compound info
    function getDecryptedCompound(uint256 compoundId) public view returns (
        string memory structure,
        string memory properties,
        bool isRevealed
    ) {
        DecryptedCompound storage d = decryptedCompounds[compoundId];
        return (d.structure, d.properties, d.isRevealed);
    }

    /// @notice Get decrypted docking info
    function getDecryptedDocking(uint256 compoundId) public view returns (
        uint32 affinityScore,
        bool isRevealed
    ) {
        DecryptedDockingResult storage d = decryptedDockings[compoundId];
        return (d.affinityScore, d.isRevealed);
    }
}
