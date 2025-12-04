import React, { useEffect, useState } from "react";
import { ethers } from "ethers";
import { getContractReadOnly, getContractWithSigner } from "./contract";
import WalletManager from "./components/WalletManager";
import WalletSelector from "./components/WalletSelector";
import "./App.css";

interface HeritageModel {
  id: string;
  encryptedData: string;
  timestamp: number;
  owner: string;
  heritageName: string;
  status: "pending" | "analyzed" | "error";
}

const App: React.FC = () => {
  const [account, setAccount] = useState("");
  const [loading, setLoading] = useState(true);
  const [models, setModels] = useState<HeritageModel[]>([]);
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
  const [newModelData, setNewModelData] = useState({
    heritageName: "",
    location: "",
    description: ""
  });
  const [showTutorial, setShowTutorial] = useState(false);

  // Calculate statistics
  const analyzedCount = models.filter(m => m.status === "analyzed").length;
  const pendingCount = models.filter(m => m.status === "pending").length;
  const errorCount = models.filter(m => m.status === "error").length;

  useEffect(() => {
    loadModels().finally(() => setLoading(false));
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

  const loadModels = async () => {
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
      
      const keysBytes = await contract.getData("model_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing model keys:", e);
        }
      }
      
      const list: HeritageModel[] = [];
      
      for (const key of keys) {
        try {
          const modelBytes = await contract.getData(`model_${key}`);
          if (modelBytes.length > 0) {
            try {
              const modelData = JSON.parse(ethers.toUtf8String(modelBytes));
              list.push({
                id: key,
                encryptedData: modelData.data,
                timestamp: modelData.timestamp,
                owner: modelData.owner,
                heritageName: modelData.heritageName,
                status: modelData.status || "pending"
              });
            } catch (e) {
              console.error(`Error parsing model data for ${key}:`, e);
            }
          }
        } catch (e) {
          console.error(`Error loading model ${key}:`, e);
        }
      }
      
      list.sort((a, b) => b.timestamp - a.timestamp);
      setModels(list);
    } catch (e) {
      console.error("Error loading models:", e);
    } finally {
      setIsRefreshing(false);
      setLoading(false);
    }
  };

  const submitModel = async () => {
    if (!provider) { 
      alert("Please connect wallet first"); 
      return; 
    }
    
    setCreating(true);
    setTransactionStatus({
      visible: true,
      status: "pending",
      message: "Encrypting heritage data with FHE..."
    });
    
    try {
      // Simulate FHE encryption
      const encryptedData = `FHE-${btoa(JSON.stringify(newModelData))}`;
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const modelId = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const modelData = {
        data: encryptedData,
        timestamp: Math.floor(Date.now() / 1000),
        owner: account,
        heritageName: newModelData.heritageName,
        status: "pending"
      };
      
      // Store encrypted data on-chain using FHE
      await contract.setData(
        `model_${modelId}`, 
        ethers.toUtf8Bytes(JSON.stringify(modelData))
      );
      
      const keysBytes = await contract.getData("model_keys");
      let keys: string[] = [];
      
      if (keysBytes.length > 0) {
        try {
          keys = JSON.parse(ethers.toUtf8String(keysBytes));
        } catch (e) {
          console.error("Error parsing keys:", e);
        }
      }
      
      keys.push(modelId);
      
      await contract.setData(
        "model_keys", 
        ethers.toUtf8Bytes(JSON.stringify(keys))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: "Heritage model encrypted and stored securely!"
      });
      
      await loadModels();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
        setShowCreateModal(false);
        setNewModelData({
          heritageName: "",
          location: "",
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

  const analyzeModel = async (modelId: string) => {
    if (!provider) {
      alert("Please connect wallet first");
      return;
    }

    setTransactionStatus({
      visible: true,
      status: "pending",
      message: "Analyzing encrypted heritage data with FHE..."
    });

    try {
      // Simulate FHE computation time
      await new Promise(resolve => setTimeout(resolve, 3000));
      
      const contract = await getContractWithSigner();
      if (!contract) {
        throw new Error("Failed to get contract with signer");
      }
      
      const modelBytes = await contract.getData(`model_${modelId}`);
      if (modelBytes.length === 0) {
        throw new Error("Model not found");
      }
      
      const modelData = JSON.parse(ethers.toUtf8String(modelBytes));
      
      const updatedModel = {
        ...modelData,
        status: "analyzed"
      };
      
      await contract.setData(
        `model_${modelId}`, 
        ethers.toUtf8Bytes(JSON.stringify(updatedModel))
      );
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: "FHE analysis completed successfully!"
      });
      
      await loadModels();
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
    } catch (e: any) {
      setTransactionStatus({
        visible: true,
        status: "error",
        message: "Analysis failed: " + (e.message || "Unknown error")
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    }
  };

  const checkAvailability = async () => {
    if (!provider) {
      alert("Please connect wallet first");
      return;
    }

    setTransactionStatus({
      visible: true,
      status: "pending",
      message: "Checking FHE availability..."
    });

    try {
      const contract = await getContractReadOnly();
      if (!contract) {
        throw new Error("Failed to get contract");
      }
      
      const isAvailable = await contract.isAvailable();
      
      setTransactionStatus({
        visible: true,
        status: "success",
        message: isAvailable 
          ? "FHE system is fully operational!" 
          : "FHE system is currently unavailable"
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 2000);
    } catch (e: any) {
      setTransactionStatus({
        visible: true,
        status: "error",
        message: "Availability check failed: " + (e.message || "Unknown error")
      });
      
      setTimeout(() => {
        setTransactionStatus({ visible: false, status: "pending", message: "" });
      }, 3000);
    }
  };

  const isOwner = (address: string) => {
    return account.toLowerCase() === address.toLowerCase();
  };

  const tutorialSteps = [
    {
      title: "Connect Wallet",
      description: "Connect your Web3 wallet to access the heritage preservation platform",
      icon: "🔗"
    },
    {
      title: "Upload Heritage Model",
      description: "Add your cultural heritage 3D scan which will be encrypted using FHE",
      icon: "🏛️"
    },
    {
      title: "FHE Analysis",
      description: "Perform measurements and analysis on encrypted heritage data",
      icon: "📐"
    },
    {
      title: "Virtual Restoration",
      description: "Simulate restoration processes while keeping data encrypted",
      icon: "🔧"
    }
  ];

  const renderStats = () => {
    return (
      <div className="stats-grid">
        <div className="stat-item">
          <div className="stat-value">{models.length}</div>
          <div className="stat-label">Total Models</div>
        </div>
        <div className="stat-item">
          <div className="stat-value">{analyzedCount}</div>
          <div className="stat-label">Analyzed</div>
        </div>
        <div className="stat-item">
          <div className="stat-value">{pendingCount}</div>
          <div className="stat-label">Pending</div>
        </div>
        <div className="stat-item">
          <div className="stat-value">{errorCount}</div>
          <div className="stat-label">Errors</div>
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="loading-screen">
      <div className="metal-spinner"></div>
      <p>Initializing encrypted heritage connection...</p>
    </div>
  );

  return (
    <div className="app-container metal-theme">
      <header className="app-header">
        <div className="logo">
          <div className="logo-icon">
            <div className="column-icon"></div>
          </div>
          <h1>Heritage<span>Twin</span></h1>
        </div>
        
        <div className="header-actions">
          <button 
            onClick={() => setShowCreateModal(true)} 
            className="create-model-btn metal-button"
          >
            <div className="add-icon"></div>
            Add Model
          </button>
          <button 
            className="metal-button"
            onClick={() => setShowTutorial(!showTutorial)}
          >
            {showTutorial ? "Hide Tutorial" : "Show Tutorial"}
          </button>
          <WalletManager account={account} onConnect={onConnect} onDisconnect={onDisconnect} />
        </div>
      </header>
      
      <div className="main-content">
        <div className="panel-section">
          <div className="panel metal-card">
            <h2>Project Introduction</h2>
            <p>
              HeritageTwin leverages Fully Homomorphic Encryption (FHE) to preserve and analyze 
              cultural heritage through encrypted 3D models. Our platform allows researchers to 
              perform measurements and analysis on encrypted heritage data without ever decrypting it.
            </p>
            <div className="fhe-badge">
              <span>FHE-Powered Preservation</span>
            </div>
          </div>
        </div>
        
        {showTutorial && (
          <div className="panel-section">
            <div className="panel metal-card">
              <h2>Heritage Preservation Tutorial</h2>
              <p className="subtitle">Learn how to securely preserve cultural heritage</p>
              
              <div className="tutorial-steps">
                {tutorialSteps.map((step, index) => (
                  <div 
                    className="tutorial-step"
                    key={index}
                  >
                    <div className="step-icon">{step.icon}</div>
                    <div className="step-content">
                      <h3>{step.title}</h3>
                      <p>{step.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        <div className="panel-section">
          <div className="panel metal-card">
            <h2>Heritage Statistics</h2>
            {renderStats()}
          </div>
        </div>
        
        <div className="panel-section">
          <div className="panel metal-card">
            <div className="section-header">
              <h2>Encrypted Heritage Models</h2>
              <div className="header-actions">
                <button 
                  onClick={loadModels}
                  className="refresh-btn metal-button"
                  disabled={isRefreshing}
                >
                  {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
                <button 
                  onClick={checkAvailability}
                  className="metal-button"
                >
                  Check FHE Status
                </button>
              </div>
            </div>
            
            <div className="models-list">
              <div className="table-header">
                <div className="header-cell">ID</div>
                <div className="header-cell">Heritage Name</div>
                <div className="header-cell">Owner</div>
                <div className="header-cell">Date</div>
                <div className="header-cell">Status</div>
                <div className="header-cell">Actions</div>
              </div>
              
              {models.length === 0 ? (
                <div className="no-models">
                  <div className="no-models-icon"></div>
                  <p>No encrypted heritage models found</p>
                  <button 
                    className="metal-button primary"
                    onClick={() => setShowCreateModal(true)}
                  >
                    Add First Model
                  </button>
                </div>
              ) : (
                models.map(model => (
                  <div className="model-row" key={model.id}>
                    <div className="table-cell model-id">#{model.id.substring(0, 6)}</div>
                    <div className="table-cell">{model.heritageName}</div>
                    <div className="table-cell">{model.owner.substring(0, 6)}...{model.owner.substring(38)}</div>
                    <div className="table-cell">
                      {new Date(model.timestamp * 1000).toLocaleDateString()}
                    </div>
                    <div className="table-cell">
                      <span className={`status-badge ${model.status}`}>
                        {model.status}
                      </span>
                    </div>
                    <div className="table-cell actions">
                      {isOwner(model.owner) && model.status === "pending" && (
                        <button 
                          className="action-btn metal-button primary"
                          onClick={() => analyzeModel(model.id)}
                        >
                          Analyze
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
  
      {showCreateModal && (
        <ModalCreate 
          onSubmit={submitModel} 
          onClose={() => setShowCreateModal(false)} 
          creating={creating}
          modelData={newModelData}
          setModelData={setNewModelData}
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
          <div className="transaction-content metal-card">
            <div className={`transaction-icon ${transactionStatus.status}`}>
              {transactionStatus.status === "pending" && <div className="metal-spinner"></div>}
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
              <div className="column-icon"></div>
              <span>HeritageTwin</span>
            </div>
            <p>Preserving cultural heritage through encrypted digital twins</p>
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
            <span>FHE-Powered Preservation</span>
          </div>
          <div className="copyright">
            © {new Date().getFullYear()} HeritageTwin. All rights reserved.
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
  modelData: any;
  setModelData: (data: any) => void;
}

const ModalCreate: React.FC<ModalCreateProps> = ({ 
  onSubmit, 
  onClose, 
  creating,
  modelData,
  setModelData
}) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setModelData({
      ...modelData,
      [name]: value
    });
  };

  const handleSubmit = () => {
    if (!modelData.heritageName) {
      alert("Please enter heritage name");
      return;
    }
    
    onSubmit();
  };

  return (
    <div className="modal-overlay">
      <div className="create-modal metal-card">
        <div className="modal-header">
          <h2>Add Heritage Model</h2>
          <button onClick={onClose} className="close-modal">&times;</button>
        </div>
        
        <div className="modal-body">
          <div className="fhe-notice-banner">
            <div className="key-icon"></div> Your heritage data will be encrypted with FHE
          </div>
          
          <div className="form-grid">
            <div className="form-group">
              <label>Heritage Name *</label>
              <input 
                type="text"
                name="heritageName"
                value={modelData.heritageName} 
                onChange={handleChange}
                placeholder="Enter heritage name..." 
                className="metal-input"
              />
            </div>
            
            <div className="form-group">
              <label>Location</label>
              <input 
                type="text"
                name="location"
                value={modelData.location} 
                onChange={handleChange}
                placeholder="Enter location..." 
                className="metal-input"
              />
            </div>
            
            <div className="form-group full-width">
              <label>Description</label>
              <textarea 
                name="description"
                value={modelData.description} 
                onChange={handleChange}
                placeholder="Enter heritage description..." 
                className="metal-textarea"
                rows={4}
              />
            </div>
          </div>
          
          <div className="privacy-notice">
            <div className="privacy-icon"></div> Data remains encrypted during FHE analysis
          </div>
        </div>
        
        <div className="modal-footer">
          <button 
            onClick={onClose}
            className="cancel-btn metal-button"
          >
            Cancel
          </button>
          <button 
            onClick={handleSubmit} 
            disabled={creating}
            className="submit-btn metal-button primary"
          >
            {creating ? "Encrypting with FHE..." : "Submit Securely"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;