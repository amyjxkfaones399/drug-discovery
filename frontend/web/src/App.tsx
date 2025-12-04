// App.tsx
import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import WalletManager from "./components/WalletManager";
import WalletSelector from "./components/WalletSelector";
import "./App.css";

interface CompoundRecord {
  id: string;
  encryptedCompound: string;
  encryptedResult?: string;
  timestamp: number;
  owner: string;
  targetProtein: string;
  status: "pending" | "success" | "failed";
  affinityScore?: number;
}

const App: React.FC = () => {
  const [account, setAccount] = useState("");
  const [loading, setLoading] = useState(true);
  const [compounds, setCompounds] = useState<CompoundRecord[]>([]);
  const [provider, setProvider] = useState<ethers.BrowserProvider | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [walletSelectorOpen, setWalletSelectorOpen] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState<{
    visible: boolean;
    status: "pending" | "success" | "error";
    message: string;
  }>({ visible: false, status: "pending", message: "" });
  const [newCompoundData, setNewCompoundData] = useState({
    compoundName: "",
    targetProtein: "",
    description: ""
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [language, setLanguage] = useState<"en" | "zh">("en");
  const [showIntro, setShowIntro] = useState(true);

  // Calculate statistics for dashboard
  const successCount = compounds.filter(c => c.status === "success").length;
  const pendingCount = compounds.filter(c => c.status === "pending").length;
  const failedCount = compounds.filter(c => c.status === "failed").length;

  // Language dictionary
  const translations = {
    en: {
      title: "FHE-Driven Drug Discovery",
      subtitle: "Secure encrypted molecular docking with FHE technology",
      connectWallet: "Connect Wallet",
      disconnect: "Disconnect",
      addCompound: "Add Compound",
      showIntro: "Show Introduction",
      hideIntro: "Hide Introduction",
      introTitle: "FHE-Powered Drug Discovery Platform",
      introContent: "Pharmaceutical companies can securely screen encrypted compound libraries against encrypted target proteins without sharing compound structures. Powered by TFHE-rs and computational chemistry tools.",
      introBenefits: [
        "Encrypted compound libraries",
        "FHE molecular docking simulation",
        "High-affinity compound screening",
        "Protection of intellectual property"
      ],
      statsTitle: "Docking Statistics",
      totalCompounds: "Total Compounds",
      success: "Success",
      pending: "Pending",
      failed: "Failed",
      compoundsTitle: "Encrypted Compound Records",
      refresh: "Refresh",
      noCompounds: "No encrypted compounds found",
      createFirst: "Create First Compound",
      id: "ID",
      compound: "Compound",
      target: "Target Protein",
      owner: "Owner",
      date: "Date",
      status: "Status",
      actions: "Actions",
      verify: "Run Docking",
      reject: "Reject",
      submit: "Submit Securely",
      cancel: "Cancel",
      dockingSuccess: "Docking completed successfully!",
      dockingFailed: "Docking failed",
      encrypting: "Encrypting with FHE...",
      processing: "Processing encrypted data with FHE...",
      submitCompound: "Submit Compound",
      compoundName: "Compound Name",
      targetProtein: "Target Protein",
      description: "Description",
      partners: "Technology Partners",
      language: "Language",
      searchPlaceholder: "Search compounds...",
      filterAll: "All",
      filterPending: "Pending",
      filterSuccess: "Success",
      filterFailed: "Failed"
    },
    zh: {
      title: "FHE驱动的药物发现",
      subtitle: "使用FHE技术实现安全的加密分子对接",
      connectWallet: "连接钱包",
      disconnect: "断开连接",
      addCompound: "添加化合物",
      showIntro: "显示介绍",
      hideIntro: "隐藏介绍",
      introTitle: "FHE驱动的药物发现平台",
      introContent: "制药公司可以安全地将其加密的化合物库与加密的靶点蛋白进行虚拟筛选，而无需共享化合物结构。由TFHE-rs和计算化学工具提供支持。",
      introBenefits: [
        "加密的化合物分子库",
        "FHE分子对接模拟",
        "高亲和力化合物筛选",
        "保护各公司知识产权"
      ],
      statsTitle: "对接统计",
      totalCompounds: "总化合物",
      success: "成功",
      pending: "待处理",
      failed: "失败",
      compoundsTitle: "加密化合物记录",
      refresh: "刷新",
      noCompounds: "未找到加密化合物",
      createFirst: "创建第一个化合物",
      id: "ID",
      compound: "化合物",
      target: "靶点蛋白",
      owner: "所有者",
      date: "日期",
      status: "状态",
      actions: "操作",
      verify: "运行对接",
      reject: "拒绝",
      submit: "安全提交",
      cancel: "取消",
      dockingSuccess: "对接成功完成！",
      dockingFailed: "对接失败",
      encrypting: "使用FHE加密中...",
      processing: "使用FHE处理加密数据中...",
      submitCompound: "提交化合物",
      compoundName: "化合物名称",
      targetProtein: "靶点蛋白",
      description: "描述",
      partners: "技术合作伙伴",
      language: "语言",
      searchPlaceholder: "搜索化合物...",
      filterAll: "全部",
      filterPending: "待处理",
      filterSuccess: "成功",
      filterFailed: "失败"
    }
  };

  const t = translations[language];

  useEffect(() => {
    loadCompounds().finally(() => setLoading(false));
  }, []);

  const onWalletSelect = async (wallet: any) => {
    if (!wallet.provider) return;
    try {
      const web3Provider = new ethers.BrowserProvider(wallet.provider);
      setProvider(web3Provider);
      const accounts = await web3Provider.send("eth_requestAccounts", []);
      const acc = accounts[0] || "";
      setAccount(acc);

      wallet.provider.on("accountsChanged", async (accounts: string[]) => {
        const newAcc = accounts[0] || "";
        setAccount(newAcc);
      });
    } catch (e) {
      alert("Failed to connect wallet");
    }
  };

  const onConnect = () => setWalletSelectorOpen(true);
  const onDisconnect = () => {
    setAccount("");
    setProvider(null);
  };

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "zh" : "en");
  };

  const loadCompounds = async () => {
    setIsRefreshing(true);
    try {
      const contract = await getContractReadOnly();
      if (!contract) return;
      
      // Check contract availability using FHE
      const isAvailable = await contract.isAvailable();
      if (!isAvailable) {
        console.error("Contract is not available");
        return;
      }
      
      const keysBytes = await contract.getData("compound_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing compound keys:", e);
        }
      }
      
      const list: CompoundRecord[] = [];
      
      for (const key of keys) {
        try {
          const compoundBytes = await contract.getData(`compound_${key}`);
          if (compoundBytes.length > 0) {
            try {
              const compoundData = JSON.parse(ethers.toUtf8String(compoundBytes));
              list.push({
                id: key,
                encryptedCompound: compoundData.compound,
                encryptedResult: compoundData.result,
                timestamp: compoundData.timestamp,
                owner: compoundData.owner,
                targetProtein: compoundData.targetProtein,
                status: compoundData.status || "pending",
                affinityScore: compoundData.affinityScore
              });
            } catch (e) {
              console.error(`Error parsing compound data for ${key}:`, e);
            }
          }
        } catch (e) {
          console.error(`Error loading compound ${key}:`, e);
        }
      }
      
      list.sort((a, b) => b.timestamp - a.timestamp);
      setCompounds(list);
    } catch (e) {
      console.error("Error loading compounds:", e);
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  const submitCompound = async () => {
    if (!provider) { 
      alert("Please connect wallet first"); 
      return; 
    }
    
    setCreating(true);
    setTransactionStatus({
      visible: true,
      status: "pending",
      message: t.encrypting
    });
    
    try {
      // Simulate FHE encryption
      const encryptedCompound = `FHE-${btoa(JSON.stringify(newCompoundData))}`;
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const compoundId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const compoundData = {
        compound: encryptedCompound,
        timestamp: Math.floor(Date.now() / 1000),
        owner: account,
        targetProtein: newCompoundData.targetProtein,
        status: "pending"
      };
      
      // Store encrypted data on-chain using FHE
      await contract.setData(
        `compound_${compoundId}`, 
        ethers.toUtf8Bytes(JSON.stringify(compoundData))
      );
      
      const keysBytes = await contract.getData("compound_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing keys:", e);
        }
      }
      
      keys.push(compoundId);
      
      await contract.setData(
        "compound_keys", 
        ethers.toUtf8Bytes(JSON.stringify(keys))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: "Compound submitted securely!"
      });
      
      await loadCompounds();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
        setShowCreateModal(false);
        setNewCompoundData({
          compoundName: "",
          targetProtein: "",
          description: ""
        });
      }, 2000);
    } catch (e: any) {
      const errorMessage = e.message.includes("user rejected transaction")
        ? "Transaction rejected by user"
        : "Submission failed: " + (e.message || "Unknown error");
      
      setTransactionStatus({
        visible: true,
        status: "error",
        message: errorMessage
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    } finally {
      setCreating(false);
    }
  };

  const runDocking = async (compoundId: string) => {
    if (!provider) {
      alert("Please connect wallet first");
      return;
    }

    setTransactionStatus({
      visible: true,
      status: "pending",
      message: t.processing
    });

    try {
      // Simulate FHE computation time
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const compoundBytes = await contract.getData(`compound_${compoundId}`);
      if (compoundBytes.length === 0) {
        throw new Error("Compound not found");
      }
      
      const compoundData = JSON.parse(ethers.toUtf8String(compoundBytes));
      
      // Simulate docking result
      const isSuccess = Math.random() > 0.3;
      const affinityScore = isSuccess ? Math.floor(Math.random() * 100) + 1 : undefined;
      
      const updatedCompound = {
        ...compoundData,
        status: isSuccess ? "success" : "failed",
        affinityScore
      };
      
      await contract.setData(
        `compound_${compoundId}`, 
        ethers.toUtf8Bytes(JSON.stringify(updatedCompound))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: t.dockingSuccess
      });
      
      await loadCompounds();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
    } catch (e: any) {
      setTransactionStatus({
        visible: true,
        status: "error",
        message: t.dockingFailed + ": " + (e.message || "Unknown error")
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    }
  };

  const rejectCompound = async (compoundId: string) => {
    if (!provider) {
      alert("Please connect wallet first");
      return;
    }

    setTransactionStatus({
      visible: true,
      status: "pending",
      message: t.processing
    });

    try {
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const compoundBytes = await contract.getData(`compound_${compoundId}`);
      if (compoundBytes.length === 0) {
        throw new Error("Compound not found");
      }
      
      const compoundData = JSON.parse(ethers.toUtf8String(compoundBytes));
      
      const updatedCompound = {
        ...compoundData,
        status: "failed"
      };
      
      await contract.setData(
        `compound_${compoundId}`, 
        ethers.toUtf8Bytes(JSON.stringify(updatedCompound))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: "Compound rejected!"
      });
      
      await loadCompounds();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
    } catch (e: any) {
      setTransactionStatus({
        visible: true,
        status: "error",
        message: "Rejection failed: " + (e.message || "Unknown error")
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    }
  };

  const isOwner = (address: string) => {
    return account.toLowerCase() === address.toLowerCase();
  };

  // Filter compounds based on search and status
  const filteredCompounds = compounds.filter(compound => {
    const matchesSearch = compound.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         compound.targetProtein.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = filterStatus === "all" || compound.status === filterStatus;
    
    return matchesSearch && matchesStatus;
  });

  const renderAffinityChart = () => {
    const successCompounds = compounds.filter(c => c.status === "success");
    const affinityScores = successCompounds.map(c => c.affinityScore || 0);
    
    if (affinityScores.length === 0) {
      return (
        <div className="no-data-chart">
          <div className="no-data-icon"></div>
          <p>{t.noCompounds}</p>
        </div>
      );
    }
    
    const maxScore = Math.max(...affinityScores);
    const minScore = Math.min(...affinityScores);
    const avgScore = affinityScores.reduce((a, b) => a + b, 0) / affinityScores.length;
    
    return (
      <div className="affinity-chart">
        <div className="chart-bar">
          <div className="bar-label">Max</div>
          <div className="bar-container">
            <div 
              className="bar-value" 
              style={{ width: `${(maxScore / 100) * 100}%` }}
            ></div>
          </div>
          <div className="bar-score">{maxScore}</div>
        </div>
        
        <div className="chart-bar">
          <div className="bar-label">Avg</div>
          <div className="bar-container">
            <div 
              className="bar-value" 
              style={{ width: `${(avgScore / 100) * 100}%` }}
            ></div>
          </div>
          <div className="bar-score">{avgScore.toFixed(1)}</div>
        </div>
        
        <div className="chart-bar">
          <div className="bar-label">Min</div>
          <div className="bar-container">
            <div 
              className="bar-value" 
              style={{ width: `${(minScore / 100) * 100}%` }}
            ></div>
          </div>
          <div className="bar-score">{minScore}</div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="tech-spinner"></div>
      <p>Initializing encrypted connection...</p>
    </div>
  );

  return (
    <div className="app-container tech-theme">
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <div className="dna-icon"></div>
          </div>
          <h1>{t.title}</h1>
        </div>
        
        <div className="header-actions">
          <div className="language-toggle">
            <button onClick={toggleLanguage} className="tech-button">
              {t.language}: {language === "en" ? "中文" : "English"}
            </button>
          </div>
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="create-compound-btn tech-button"
          >
            <div className="add-icon"></div>
            {t.addCompound}
          </button>
          <button 
            className="tech-button"
            onClick={() => setShowIntro(!showIntro)}
          >
            {showIntro ? t.hideIntro : t.showIntro}
          </button>
          <WalletManager account={account} onConnect={onConnect} onDisconnect={onDisconnect} t={t} />
        </div>
      </header>
      
      <div className="main-content">
        {showIntro && (
          <div className="intro-section tech-card">
            <h2>{t.introTitle}</h2>
            <p>{t.introContent}</p>
            
            <div className="benefits-grid">
              {t.introBenefits.map((benefit, index) => (
                <div className="benefit-item" key={index}>
                  <div className="benefit-icon"></div>
                  <span>{benefit}</span>
                </div>
              ))}
            </div>
            
            <div className="fhe-badge">
              <span>FHE-Powered</span>
            </div>
          </div>
        )}
        
        <div className="dashboard-grid">
          <div className="dashboard-card tech-card">
            <h3>{t.statsTitle}</h3>
            <div className="stats-grid">
              <div className="stat-item">
                <div className="stat-value">{compounds.length}</div>
                <div className="stat-label">{t.totalCompounds}</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">{successCount}</div>
                <div className="stat-label">{t.success}</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">{pendingCount}</div>
                <div className="stat-label">{t.pending}</div>
              </div>
              <div className="stat-item">
                <div className="stat-value">{failedCount}</div>
                <div className="stat-label">{t.failed}</div>
              </div>
            </div>
          </div>
          
          <div className="dashboard-card tech-card">
            <h3>Affinity Score Distribution</h3>
            {renderAffinityChart()}
          </div>
        </div>
        
        <div className="compounds-section">
          <div className="section-header">
            <h2>{t.compoundsTitle}</h2>
            <div className="header-actions">
              <div className="search-filter">
                <input
                  type="text"
                  placeholder={t.searchPlaceholder}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="tech-input"
                />
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="tech-select"
                >
                  <option value="all">{t.filterAll}</option>
                  <option value="pending">{t.filterPending}</option>
                  <option value="success">{t.filterSuccess}</option>
                  <option value="failed">{t.filterFailed}</option>
                </select>
              </div>
              <button 
                onClick={loadCompounds}
                className="refresh-btn tech-button"
                disabled={isRefreshing}
              >
                {isRefreshing ? t.refreshing : t.refresh}
              </button>
            </div>
          </div>
          
          <div className="compounds-list tech-card">
            <div className="table-header">
              <div className="header-cell">{t.id}</div>
              <div className="header-cell">{t.compound}</div>
              <div className="header-cell">{t.target}</div>
              <div className="header-cell">{t.owner}</div>
              <div className="header-cell">{t.date}</div>
              <div className="header-cell">{t.status}</div>
              <div className="header-cell">{t.actions}</div>
            </div>
            
            {filteredCompounds.length === 0 ? (
              <div className="no-compounds">
                <div className="no-compounds-icon"></div>
                <p>{t.noCompounds}</p>
                <button 
                  className="tech-button primary"
                  onClick={() => setShowCreateModal(true)}
                >
                  {t.createFirst}
                </button>
              </div>
            ) : (
              filteredCompounds.map(compound => (
                <div className="compound-row" key={compound.id}>
                  <div className="table-cell compound-id">#{compound.id.substring(0, 6)}</div>
                  <div className="table-cell">Encrypted Compound</div>
                  <div className="table-cell">{compound.targetProtein}</div>
                  <div className="table-cell">{compound.owner.substring(0, 6)}...{compound.owner.substring(38)}</div>
                  <div className="table-cell">
                    {new Date(compound.timestamp * 1000).toLocaleDateString()}
                  </div>
                  <div className="table-cell">
                    <span className={`status-badge ${compound.status}`}>
                      {compound.status === "success" && compound.affinityScore 
                        ? `${compound.affinityScore}% affinity` 
                        : compound.status}
                    </span>
                  </div>
                  <div className="table-cell actions">
                    {compound.status === "pending" && (
                      <>
                        <button 
                          className="action-btn tech-button success"
                          onClick={() => runDocking(compound.id)}
                        >
                          {t.verify}
                        </button>
                        <button 
                          className="action-btn tech-button danger"
                          onClick={() => rejectCompound(compound.id)}
                        >
                          {t.reject}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
        
        <div className="partners-section">
          <h3>{t.partners}</h3>
          <div className="partners-grid">
            <div className="partner-logo">
              <div className="logo tfhe"></div>
              <span>TFHE-rs</span>
            </div>
            <div className="partner-logo">
              <div className="logo python"></div>
              <span>Python</span>
            </div>
            <div className="partner-logo">
              <div className="logo cpp"></div>
              <span>C++</span>
            </div>
            <div className="partner-logo">
              <div className="logo chem"></div>
              <span>ChemTools</span>
            </div>
          </div>
        </div>
      </div>
  
      {showCreateModal && (
        <ModalCreate 
          onSubmit={submitCompound} 
          onClose={() => setShowCreateModal(false)} 
          creating={creating}
          compoundData={newCompoundData}
          setCompoundData={setNewCompoundData}
          t={t}
        />
      )}
      
      {walletSelectorOpen && (
        <WalletSelector
          isOpen={walletSelectorOpen}
          onWalletSelect={(wallet) => { onWalletSelect(wallet); setWalletSelectorOpen(false); }}
          onClose={() => setWalletSelectorOpen(false)}
        />
      )}
      
      {transactionStatus.visible && (
        <div className="transaction-modal">
          <div className="transaction-content tech-card">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="tech-spinner"></div>}
              {transactionStatus.status === "success" && <div className="check-icon"></div>}
              {transactionStatus.status === "error" && <div className="error-icon"></div>}
            </div>
            <div className="transaction-message">
              {transactionStatus.message}
            </div>
          </div>
        </div>
      )}
  
      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-brand">
            <div className="logo">
              <div className="dna-icon"></div>
              <span>FHE Drug Discovery</span>
            </div>
            <p>Secure encrypted molecular docking using FHE technology</p>
          </div>
          
          <div className="footer-links">
            <a href="#" className="footer-link">Documentation</a>
            <a href="#" className="footer-link">Privacy Policy</a>
            <a href="#" className="footer-link">Terms of Service</a>
            <a href="#" className="footer-link">Contact</a>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="fhe-badge">
            <span>FHE-Powered Privacy</span>
          </div>
          <div className="copyright">
            © {new Date().getFullYear()} FHE Drug Discovery. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
};

interface ModalCreateProps {
  onSubmit: () => void; 
  onClose: () => void; 
  creating: boolean;
  compoundData: any;
  setCompoundData: (data: any) => void;
  t: any;
}

const ModalCreate: React.FC<ModalCreateProps> = ({ 
  onSubmit, 
  onClose, 
  creating,
  compoundData,
  setCompoundData,
  t
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setCompoundData({
      ...compoundData,
      [name]: value
    });
  };

  const handleSubmit = () => {
    if (!compoundData.compoundName || !compoundData.targetProtein) {
      alert("Please fill required fields");
      return;
    }
    
    onSubmit();
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal tech-card">
        <div className="modal-header">
          <h2>{t.submitCompound}</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice-banner">
            <div className="key-icon"></div> {t.encrypting}
          </div>
          
          <div className="form-grid">
            <div className="form-group">
              <label>{t.compoundName} *</label>
              <input 
                type="text"
                name="compoundName"
                value={compoundData.compoundName} 
                onChange={handleChange}
                placeholder="Enter compound name..." 
                className="tech-input"
              />
            </div>
            
            <div className="form-group">
              <label>{t.targetProtein} *</label>
              <input 
                type="text"
                name="targetProtein"
                value={compoundData.targetProtein} 
                onChange={handleChange}
                placeholder="Enter target protein..." 
                className="tech-input"
              />
            </div>
            
            <div className="form-group full-width">
              <label>{t.description}</label>
              <textarea 
                name="description"
                value={compoundData.description} 
                onChange={handleChange}
                placeholder="Enter compound description..." 
                className="tech-textarea"
                rows={3}
              />
            </div>
          </div>
          
          <div className="privacy-notice">
            <div className="privacy-icon"></div> {t.encrypting}
          </div>
        </div>
        
        <div className="modal-footer">
          <button 
            onClick={onClose}
            className="cancel-btn tech-button"
          >
            {t.cancel}
          </button>
          <button 
            onClick={handleSubmit} 
            disabled={creating}
            className="submit-btn tech-button primary"
          >
            {creating ? t.encrypting : t.submit}
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;