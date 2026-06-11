import { useState, useEffect, useRef } from 'react';
import './App.css';

function App() {
  const [file, setFile] = useState(null);
  const [contactFile, setContactFile] = useState(null);
  const [activeSheet, setActiveSheet] = useState(0);
  const [error, setError] = useState('');
  const [editingCell, setEditingCell] = useState(null);
  const [mappings, setMappings] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [regions, setRegions] = useState([]);
  const [totalScore, setTotalScore] = useState(0);
  const [isEditing, setIsEditing] = useState(false);
  const [pointsDeduction, setPointsDeduction] = useState(10);
  const [contactFiles, setContactFiles] = useState(() => {
    try {
      const saved = localStorage.getItem('contactFiles');
      if (saved) {
        const files = JSON.parse(saved);
        // 修复元数据键类型（将字符串键转换为数字）
        files.forEach(file => {
          if (file.data && file.data.sheets) {
            file.data.sheets.forEach(sheet => {
              if (sheet.data) {
                sheet.data.forEach(row => {
                  if (row.__metadata) {
                    const newMetadata = {};
                    Object.keys(row.__metadata).forEach(key => {
                      newMetadata[parseInt(key)] = row.__metadata[key];
                    });
                    row.__metadata = newMetadata;
                  }
                });
              }
            });
          }
        });
        return files;
      }
      return [];
    } catch {
      return [];
    }
  }); // 联络文件列表
  const [activeContactFile, setActiveContactFile] = useState(null); // 当前活动的联络文件
  const [showTemplateModal, setShowTemplateModal] = useState(false); // 是否显示保存模版弹窗
  const [templateName, setTemplateName] = useState(''); // 模版名称
  const [contactFileTemplates, setContactFileTemplates] = useState(() => {
    try {
      const saved = localStorage.getItem('contactFileTemplates');
      if (saved) {
        const templates = JSON.parse(saved);
        // 修复元数据键类型（将字符串键转换为数字）
        templates.forEach(template => {
          if (template.data && template.data.sheets) {
            template.data.sheets.forEach(sheet => {
              if (sheet.data) {
                sheet.data.forEach(row => {
                  if (row.__metadata) {
                    const newMetadata = {};
                    Object.keys(row.__metadata).forEach(key => {
                      newMetadata[parseInt(key)] = row.__metadata[key];
                    });
                    row.__metadata = newMetadata;
                  }
                });
              }
            });
          }
        });
        return templates;
      }
      return [];
    } catch {
      return [];
    }
  }); // 联络文件模版列表
  const [showTemplateViewModal, setShowTemplateViewModal] = useState(false); // 是否显示查看模版弹窗
  const [selectedTemplate, setSelectedTemplate] = useState(null); // 当前选中的模版
  const [templateSearch, setTemplateSearch] = useState(''); // 模版搜索关键词
  const tableRef = useRef(null);

  const deepCopyWithMetadata = (file, sheetIndex) => {
    const copy = JSON.parse(JSON.stringify(file));
    const originalSheet = file.sheets[sheetIndex];
    const copySheet = copy.sheets[sheetIndex];
    
    for (let i = 0; i < originalSheet.data.length; i++) {
      if (originalSheet.data[i].__metadata) {
        copySheet.data[i].__metadata = JSON.parse(JSON.stringify(originalSheet.data[i].__metadata));
      }
    }
    return copy;
  };

  // 生成联络文件特征（基于标题项和不考核项的位置）
  const generateFileSignature = (fileData) => {
    if (!fileData || !fileData.sheets || fileData.sheets.length === 0) {
      return '';
    }
    
    const sheet = fileData.sheets[0];
    const signature = [];
    
    // 包含标题行（第一行）的所有列
    if (sheet.data.length > 0) {
      for (let col = 0; col < sheet.data[0].length; col++) {
        signature.push(`header,${col},${sheet.data[0][col] || ''}`);
      }
    }
    
    // 包含不考核项的位置和内容
    for (let row = 0; row < sheet.data.length; row++) {
      for (let col = 0; col < sheet.data[row].length; col++) {
        if (sheet.data[row].__metadata && sheet.data[row].__metadata[col] && sheet.data[row].__metadata[col].excluded) {
          signature.push(`excluded,${row},${col},${sheet.data[row][col] || ''}`);
        }
      }
    }
    
    return signature.sort().join('|');
  };

  // 更新联络文件并同步到列表
  const updateContactFileAndList = (newFileData) => {
    setContactFile(newFileData);
    
    // 同时更新contactFiles列表中的对应文件
    setContactFiles(prevFiles => {
      const signature = generateFileSignature(newFileData);
      return prevFiles.map(file => {
        if (file.signature === signature) {
          return {
            ...file,
            data: deepCopyWithMetadata(newFileData, 0)
          };
        }
        return file;
      });
    });
  };

  // 保存联络文件
  const saveContactFile = (fileData) => {
    const signature = generateFileSignature(fileData);
    const existingFile = contactFiles.find(f => f.signature === signature);
    
    if (existingFile) {
      // 如果找到匹配的文件类型，应用相同的不考核项设置
      const updatedFile = deepCopyWithMetadata(fileData, 0);
      const existingSheet = existingFile.data.sheets[0];
      const updatedSheet = updatedFile.sheets[0];
      
      // 复制不考核项设置
      for (let row = 0; row < existingSheet.data.length; row++) {
        if (existingSheet.data[row].__metadata) {
          if (!updatedSheet.data[row].__metadata) {
            updatedSheet.data[row].__metadata = {};
          }
          Object.keys(existingSheet.data[row].__metadata).forEach(col => {
            if (existingSheet.data[row].__metadata[col].excluded) {
              updatedSheet.data[row].__metadata[col] = {
                ...updatedSheet.data[row].__metadata[col],
                excluded: true
              };
            }
          });
        }
      }
      
      // 添加到列表（同类型文件也要显示）
      setContactFiles(prevFiles => {
        const newFile = {
          id: Date.now().toString(),
          name: fileData.name || `联络文件_${prevFiles.length + 1}`,
          data: updatedFile,
          signature: signature
        };
        return [...prevFiles, newFile];
      });
      
      return updatedFile;
    } else {
      // 新的文件类型，添加到列表
      const fileDataCopy = deepCopyWithMetadata(fileData, 0);
      setContactFiles(prevFiles => {
        const newFile = {
          id: Date.now().toString(),
          name: fileData.name || `联络文件_${prevFiles.length + 1}`,
          data: fileDataCopy,
          signature: signature
        };
        return [...prevFiles, newFile];
      });
      return fileDataCopy;
    }
  };

  // 保存联络文件模版
  const saveContactFileTemplate = () => {
    if (!contactFile || !templateName.trim()) return;
    
    const signature = generateFileSignature(contactFile);
    const newTemplate = {
      id: Date.now().toString(),
      name: templateName.trim(),
      data: deepCopyWithMetadata(contactFile, 0),
      signature: signature,
      createdAt: new Date().toLocaleString()
    };
    
    setContactFileTemplates([...contactFileTemplates, newTemplate]);
    
    // 同时更新contactFiles列表中对应的文件数据
    setContactFiles(prevFiles => {
      return prevFiles.map(file => {
        if (file.signature === signature) {
          return {
            ...file,
            data: deepCopyWithMetadata(contactFile, 0)
          };
        }
        return file;
      });
    });
    
    setShowTemplateModal(false);
    setTemplateName('');
  };

  // 删除联络文件模版
  const deleteContactFileTemplate = (templateId) => {
    setContactFileTemplates(contactFileTemplates.filter(template => template.id !== templateId));
  };

  // 删除联络文件
  const deleteContactFile = (fileId) => {
    setContactFiles(contactFiles.filter(file => file.id !== fileId));
  };

  // 查看联络文件模版
  const viewContactFileTemplate = (template) => {
    const templateCopy = deepCopyWithMetadata(template.data, 0);
    setSelectedTemplate({
      ...template,
      data: templateCopy
    });
    setShowTemplateViewModal(true);
  };

  // 过滤模版列表
  const filteredTemplates = contactFileTemplates.filter(template => 
    template.name.toLowerCase().includes(templateSearch.toLowerCase())
  );

  // 查找匹配的联络文件模版（模糊匹配）
  const findMatchingTemplate = (fileData) => {
    if (!fileData || !fileData.sheets || fileData.sheets.length === 0) {
      return null;
    }
    
    const currentSheet = fileData.sheets[0];
    
    // 遍历所有模版，寻找匹配的
    for (const template of contactFileTemplates) {
      const templateSheet = template.data.sheets[0];
      
      // 检查标题行是否匹配
      if (templateSheet.data.length === 0 || currentSheet.data.length === 0) {
        continue;
      }
      
      const templateHeader = templateSheet.data[0];
      const currentHeader = currentSheet.data[0];
      
      // 标题列数不同，不匹配
      if (templateHeader.length !== currentHeader.length) {
        continue;
      }
      
      // 标题内容必须完全匹配
      let headerMatch = true;
      for (let col = 0; col < templateHeader.length; col++) {
        if (templateHeader[col] !== currentHeader[col]) {
          headerMatch = false;
          break;
        }
      }
      if (!headerMatch) {
        continue;
      }
      
      // 检查不考核项的位置和内容是否匹配
      let excludedMatch = true;
      
      // 收集模版中的不考核项
      const templateExcludedItems = [];
      for (let row = 0; row < templateSheet.data.length; row++) {
        if (templateSheet.data[row].__metadata) {
          Object.keys(templateSheet.data[row].__metadata).forEach(colStr => {
            const col = parseInt(colStr);
            if (templateSheet.data[row].__metadata[col].excluded) {
              templateExcludedItems.push({
                row, 
                col, 
                value: templateSheet.data[row][col] || ''
              });
            }
          });
        }
      }
      
      // 收集当前文件中的不考核项（如果有）
      const currentExcludedItems = [];
      for (let row = 0; row < currentSheet.data.length; row++) {
        if (currentSheet.data[row] && currentSheet.data[row].__metadata) {
          Object.keys(currentSheet.data[row].__metadata).forEach(colStr => {
            const col = parseInt(colStr);
            if (currentSheet.data[row].__metadata[col].excluded) {
              currentExcludedItems.push({
                row, 
                col, 
                value: currentSheet.data[row][col] || ''
              });
            }
          });
        }
      }
      
      // 不考核项数量不同，不匹配
      if (templateExcludedItems.length !== currentExcludedItems.length) {
        continue;
      }
      
      // 检查每个不考核项的位置和内容是否匹配
      for (const templateItem of templateExcludedItems) {
        const currentItem = currentExcludedItems.find(
          item => item.row === templateItem.row && item.col === templateItem.col
        );
        
        if (!currentItem || currentItem.value !== templateItem.value) {
          excludedMatch = false;
          break;
        }
      }
      
      if (excludedMatch) {
        // 找到匹配的模版
        return template;
      }
    }
    
    return null;
  };

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setError('');
  };

  const handleUpload = async () => {
    if (!file) {
      setError('请选择文件');
      return;
    }

    try {
      console.log('开始上传文件:', file.name);
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('http://localhost:5227/api/file/upload', {
        method: 'POST',
        body: formData
      });

      console.log('响应状态:', response.status);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(`上传失败: ${errorData.error || response.statusText}`);
      }

      let data = await response.json();
      console.log('上传成功，返回数据:', data);
      
      // 查找匹配的联络文件模版（基于标题和内容结构）
      let matchingTemplate = null;
      
      // 首先尝试通过完整签名匹配
      matchingTemplate = findMatchingTemplate(data);
      
      // 如果没有找到匹配的模版，尝试基于标题和内容结构进行模糊匹配
      if (!matchingTemplate && contactFileTemplates.length > 0) {
        const currentSheet = data.sheets[0];
        
        for (const template of contactFileTemplates) {
          const templateSheet = template.data.sheets[0];
          
          // 检查标题行是否匹配
          if (templateSheet.data.length === 0 || currentSheet.data.length === 0) {
            continue;
          }
          
          const templateHeader = templateSheet.data[0];
          const currentHeader = currentSheet.data[0];
          
          // 标题列数不同，不匹配
          if (templateHeader.length !== currentHeader.length) {
            continue;
          }
          
          // 标题内容必须完全匹配
          let headerMatch = true;
          for (let col = 0; col < templateHeader.length; col++) {
            if (templateHeader[col] !== currentHeader[col]) {
              headerMatch = false;
              break;
            }
          }
          if (!headerMatch) {
            continue;
          }
          
          // 检查不考核项的位置
          let structureMatch = true;
          
          // 收集模版中的不考核项位置
          const templateExcludedPositions = [];
          for (let row = 0; row < templateSheet.data.length; row++) {
            if (templateSheet.data[row].__metadata) {
              Object.keys(templateSheet.data[row].__metadata).forEach(colStr => {
                const col = parseInt(colStr);
                if (templateSheet.data[row].__metadata[col].excluded) {
                  templateExcludedPositions.push({ row, col });
                }
              });
            }
          }
          
          // 检查这些位置的内容是否匹配
          for (const pos of templateExcludedPositions) {
            if (pos.row < currentSheet.data.length && pos.col < currentSheet.data[pos.row].length) {
              const templateValue = templateSheet.data[pos.row][pos.col] || '';
              const currentValue = currentSheet.data[pos.row][pos.col] || '';
              if (templateValue !== currentValue) {
                structureMatch = false;
                break;
              }
            } else {
              structureMatch = false;
              break;
            }
          }
          
          if (structureMatch) {
            matchingTemplate = template;
            break;
          }
        }
      }
      
      if (matchingTemplate) {
        // 应用模版的不考核项设置
        const updatedFile = deepCopyWithMetadata(data, 0);
        const templateSheet = matchingTemplate.data.sheets[0];
        const updatedSheet = updatedFile.sheets[0];
        
        // 复制不考核项设置
        for (let row = 0; row < templateSheet.data.length; row++) {
          if (templateSheet.data[row].__metadata) {
            if (!updatedSheet.data[row]) {
              updatedSheet.data[row] = [];
            }
            if (!updatedSheet.data[row].__metadata) {
              updatedSheet.data[row].__metadata = {};
            }
            Object.keys(templateSheet.data[row].__metadata).forEach(colStr => {
              const col = parseInt(colStr);
              if (templateSheet.data[row].__metadata[col].excluded) {
                updatedSheet.data[row].__metadata[col] = {
                  ...updatedSheet.data[row].__metadata[col],
                  excluded: true
                };
              }
            });
          }
        }
        data = updatedFile;
      }
      
      // 保存联络文件并应用不考核项设置
      data = saveContactFile(data);
      
      // 确保使用深拷贝后的数据
      const dataCopy = deepCopyWithMetadata(data, 0);
      setContactFile(dataCopy);
      setActiveContactFile(dataCopy);
      setActiveSheet(0);
      
      // Extract headers for mapping
      if (data.sheets && data.sheets.length > 0 && data.sheets[0].data && data.sheets[0].data.length > 0) {
        const headers = data.sheets[0].data[0];
        // Default mapping: use header as assessment item
        const newMappings = headers.map(header => ({ header, assessmentItem: header }));
        setMappings(newMappings);
      }

      // Set regions
      if (data.sheets && data.sheets.length > 0) {
        setRegions(data.sheets[0].regions || []);
      }

    } catch (err) {
      console.error('上传错误:', err);
      setError(err.message);
    }
  };

  const handleCellEdit = (rowIndex, colIndex) => {
    if (isEditing) {
      setEditingCell({ row: rowIndex, col: colIndex });
    }
  };

  const handleCellChange = (value, rowIndex, colIndex) => {
    if (isEditing) {
      const updatedFile = deepCopyWithMetadata(contactFile, activeSheet);
      updatedFile.sheets[activeSheet].data[rowIndex][colIndex] = value;
      updateContactFileAndList(updatedFile);
      setEditingCell(null);
    }
  };

  const handleKeyboardNavigation = (e) => {
    if (!editingCell) return;

    const { row, col } = editingCell;
    const sheet = contactFile.sheets[activeSheet];
    
    switch (e.key) {
      case 'Enter':
      case 'ArrowDown':
        if (row < sheet.data.length - 1) {
          setEditingCell({ row: row + 1, col });
        }
        break;
      case 'ArrowUp':
        if (row > 0) {
          setEditingCell({ row: row - 1, col });
        }
        break;
      case 'ArrowRight':
      case 'Tab':
        e.preventDefault();
        if (col < sheet.data[row].length - 1) {
          setEditingCell({ row, col: col + 1 });
        } else if (row < sheet.data.length - 1) {
          setEditingCell({ row: row + 1, col: 0 });
        }
        break;
      case 'ArrowLeft':
        if (col > 0) {
          setEditingCell({ row, col: col - 1 });
        }
        break;
      default:
        break;
    }
  };

  const handleExport = async (format) => {
    if (!contactFile) {
      setError('请先导入文件');
      return;
    }

    try {
      const response = await fetch(`http://localhost:5227/api/file/export/${format}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(contactFile)
      });

      if (!response.ok) {
        throw new Error('导出失败');
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `contact_file.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleMappingChange = (index, field, value) => {
    const updatedMappings = [...mappings];
    updatedMappings[index][field] = value;
    setMappings(updatedMappings);
  };

  const generateAssessments = () => {
    if (!contactFile || mappings.length === 0) return;

    const sheet = contactFile.sheets[activeSheet];
    const headerRow = sheet.data[0];
    const assessmentsList = [];

    for (let row = 1; row < sheet.data.length; row++) {
      for (let col = 0; col < sheet.data[row].length; col++) {
        const header = headerRow[col];
        const mapping = mappings.find(m => m.header === header);
        const existingMetadata = sheet.data[row] && sheet.data[row].__metadata && sheet.data[row].__metadata[col];
        const isExcluded = existingMetadata ? existingMetadata.excluded : false;
        
        if (mapping && mapping.assessmentItem && sheet.data[row][col] && sheet.data[row][col].trim() !== '') {
          assessmentsList.push({
            rowIndex: row,
            colIndex: col,
            itemName: mapping.assessmentItem,
            expectedValue: sheet.data[row][col],
            actualValue: existingMetadata ? existingMetadata.actualValue : '',
            isCorrect: existingMetadata ? existingMetadata.actualValue === sheet.data[row][col] : false,
            excluded: isExcluded
          });
        }
      }
    }

    setAssessments(assessmentsList);
  };

  const handleActualValueChange = (index, value) => {
    const updatedAssessments = [...assessments];
    updatedAssessments[index].actualValue = value;
    if (value === '' || value === null || value === undefined) {
      updatedAssessments[index].isCorrect = false;
    } else {
      updatedAssessments[index].isCorrect = value === updatedAssessments[index].expectedValue;
    }
    setAssessments(updatedAssessments);
    
    updateContactFileWithActualValues(updatedAssessments);
  };

  const updateContactFileWithActualValues = (updatedAssessments) => {
    if (!contactFile) return;

    const updatedFile = deepCopyWithMetadata(contactFile, activeSheet);
    const sheet = updatedFile.sheets[activeSheet];

    updatedAssessments.forEach(assessment => {
      const row = assessment.rowIndex;
      const col = assessment.colIndex;
      
      if (sheet.data[row] && sheet.data[row][col] !== undefined) {
        if (!sheet.data[row].__metadata) {
          sheet.data[row].__metadata = {};
        }
        const existingExcluded = sheet.data[row].__metadata[col] ? sheet.data[row].__metadata[col].excluded : false;
        sheet.data[row].__metadata[col] = {
          actualValue: assessment.actualValue,
          isCorrect: assessment.isCorrect,
          excluded: assessment.excluded !== undefined ? assessment.excluded : existingExcluded
        };
      }
    });

    updateContactFileAndList(updatedFile);
  };

  const handleRegionWeightChange = (index, value) => {
    const updatedRegions = [...regions];
    updatedRegions[index].weight = parseFloat(value) || 0;
    setRegions(updatedRegions);
    calculateScore(updatedRegions);
  };

  const calculateScore = (updatedRegions) => {
    console.log('Calculating score with regions:', updatedRegions);
    if (!contactFile) {
      console.log('No contact file, setting score to 0');
      setTotalScore(0);
      return;
    }

    const sheet = contactFile.sheets[activeSheet];
    let totalWeightedScore = 0;
    let totalWeight = 0;

    if (updatedRegions.length > 0) {
      // Calculate score based on regions
      updatedRegions.forEach(region => {
        // Count incorrect items in the region
        let incorrectCount = 0;
        let totalItems = 0;

        for (let row = region.startRow; row <= region.endRow; row++) {
          if (!sheet.data[row]) continue;
          
          for (let col = 0; col < sheet.data[row].length; col++) {
            if (sheet.data[row].__metadata && sheet.data[row].__metadata[col]) {
              const metadata = sheet.data[row].__metadata[col];
              if (metadata.excluded) continue;
              
              if (metadata.actualValue === '' || metadata.actualValue === null || metadata.actualValue === undefined) {
                incorrectCount++;
                totalItems++;
              } else if (metadata.actualValue.trim() !== '') {
                if (!metadata.isCorrect) {
                  incorrectCount++;
                }
                totalItems++;
              }
            }
          }
        }

        // Calculate region score (100 points, deduct pointsDeduction per error, minimum 0)
        let regionScore = totalItems > 0 ? Math.max(0, 100 - (incorrectCount * pointsDeduction)) : 100;
        region.score = regionScore;
        console.log(`Region ${region.name}: incorrect=${incorrectCount}, total=${totalItems}, score=${regionScore}, weight=${region.weight}`);

        // Calculate weighted score
        totalWeightedScore += regionScore * region.weight;
        totalWeight += region.weight;
      });
    } else {
      // Calculate score for entire sheet if no regions defined
      let incorrectCount = 0;
      let totalItems = 0;

      for (let row = 1; row < sheet.data.length; row++) {
        if (!sheet.data[row]) continue;
        
        for (let col = 0; col < sheet.data[row].length; col++) {
          if (sheet.data[row].__metadata && sheet.data[row].__metadata[col]) {
            const metadata = sheet.data[row].__metadata[col];
            if (metadata.excluded) continue;
            
            if (metadata.actualValue === '' || metadata.actualValue === null || metadata.actualValue === undefined) {
              incorrectCount++;
              totalItems++;
            } else if (metadata.actualValue.trim() !== '') {
              if (!metadata.isCorrect) {
                incorrectCount++;
              }
              totalItems++;
            }
          }
        }
      }

      // Calculate overall score
      const overallScore = totalItems > 0 ? Math.max(0, 100 - (incorrectCount * pointsDeduction)) : 100;
      console.log(`Overall: incorrect=${incorrectCount}, total=${totalItems}, score=${overallScore}`);
      totalWeightedScore = overallScore;
      totalWeight = 1;
    }

    // Calculate total score
    const finalScore = totalWeight > 0 ? totalWeightedScore / totalWeight : 0;
    console.log(`Total weighted score: ${totalWeightedScore}, total weight: ${totalWeight}, final score: ${finalScore}`);
    setTotalScore(finalScore);
  };

  useEffect(() => {
    calculateScore(regions);
  }, [contactFile]);

  useEffect(() => {
    calculateScore(regions);
  }, [pointsDeduction]);

  useEffect(() => {
    if (contactFile && assessments.length > 0) {
      generateAssessments();
    }
  }, [contactFile]);

  useEffect(() => {
    try {
      localStorage.setItem('contactFiles', JSON.stringify(contactFiles));
    } catch (error) {
      console.error('Failed to save contactFiles to localStorage:', error);
    }
  }, [contactFiles]);

  useEffect(() => {
    try {
      localStorage.setItem('contactFileTemplates', JSON.stringify(contactFileTemplates));
    } catch (error) {
      console.error('Failed to save contactFileTemplates to localStorage:', error);
    }
  }, [contactFileTemplates]);

  return (
    <div className="app" onKeyDown={handleKeyboardNavigation} tabIndex="0">
      <h1>联络文件解析系统</h1>
      
      <div className="upload-section">
        <input type="file" accept=".xlsx,.xls" onChange={handleFileChange} />
        <button onClick={handleUpload}>导入文件</button>
        {error && <div className="error">{error}</div>}
      </div>

      {/* 联络文件列表 */}
      {contactFiles.length > 0 && (
        <div className="contact-files-section">
          <h3>联络文件列表</h3>
          <div className="contact-files-list">
            {contactFiles.map((file, index) => (
              <div key={file.id} className="contact-file-item">
                <span>{index + 1}. {file.name}</span>
                <div className="contact-file-actions">
                  <button onClick={() => {
                    const fileDataCopy = deepCopyWithMetadata(file.data, 0);
                    setContactFile(fileDataCopy);
                    setActiveContactFile(fileDataCopy);
                    setActiveSheet(0);
                    // Extract headers for mapping
                    if (fileDataCopy.sheets && fileDataCopy.sheets.length > 0 && fileDataCopy.sheets[0].data && fileDataCopy.sheets[0].data.length > 0) {
                      const headers = fileDataCopy.sheets[0].data[0];
                      const newMappings = headers.map(header => ({ header, assessmentItem: header }));
                      setMappings(newMappings);
                      // 生成考核项，确保不考核项状态被正确应用
                      setTimeout(() => {
                        generateAssessments();
                      }, 0);
                    }
                    // Set regions
                    if (fileDataCopy.sheets && fileDataCopy.sheets.length > 0) {
                      setRegions(fileDataCopy.sheets[0].regions || []);
                    }
                  }}>
                    选择
                  </button>
                  <button onClick={() => deleteContactFile(file.id)} className="delete-contact-file-button">
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 联络文件模版列表 */}
      {contactFileTemplates.length > 0 && (
        <div className="contact-file-templates-section">
          <div className="template-header">
            <h3>联络文件模版列表</h3>
            <div className="template-search">
              <input
                type="text"
                value={templateSearch}
                onChange={(e) => setTemplateSearch(e.target.value)}
                placeholder="搜索模版名称"
              />
            </div>
          </div>
          <div className="contact-file-templates-list">
            {filteredTemplates.map((template, index) => (
              <div key={template.id} className="contact-file-template-item">
                <span>{index + 1}. {template.name}</span>
                <span className="template-created-at">{template.createdAt}</span>
                <div className="template-actions">
                  <button onClick={() => viewContactFileTemplate(template)} className="view-template-button">
                    查看
                  </button>
                  <button onClick={() => deleteContactFileTemplate(template.id)} className="delete-template-button">
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 保存模版弹窗 */}
      {showTemplateModal && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>保存联络文件模版</h3>
            <div className="modal-content">
              <label>模版名称:</label>
              <input
                type="text"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
                placeholder="请输入模版名称"
              />
            </div>
            <div className="modal-actions">
              <button onClick={() => setShowTemplateModal(false)}>取消</button>
              <button onClick={saveContactFileTemplate}>保存</button>
            </div>
          </div>
        </div>
      )}

      {/* 查看模版弹窗 */}
      {showTemplateViewModal && selectedTemplate && (
        <div className="modal-overlay">
          <div className="modal view-modal">
            <h3>查看联络文件模版: {selectedTemplate.name}</h3>
            <div className="modal-content">
              <div className="template-details">
                <p><strong>创建时间:</strong> {selectedTemplate.createdAt}</p>
                <div className="template-preview">
                  <h4>模版内容预览</h4>
                  {selectedTemplate.data.sheets[0] && (
                    <table className="contact-table">
                      <tbody>
                        {selectedTemplate.data.sheets[0].data.map((row, rowIndex) => (
                          <tr key={rowIndex}>
                            {row.map((cell, colIndex) => {
                              let cellClass = '';
                              let isExcluded = false;
                              if (row.__metadata && row.__metadata[colIndex]) {
                                const metadata = row.__metadata[colIndex];
                                isExcluded = metadata.excluded || false;
                              }
                              return (
                                <td 
                                  key={colIndex} 
                                  className={`${isExcluded ? 'excluded-cell' : ''}`}
                                >
                                  {cell}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-actions">
              <button onClick={() => setShowTemplateViewModal(false)}>关闭</button>
            </div>
          </div>
        </div>
      )}

      {contactFile && (
        <>
          <div className="file-content">
          <div className="file-header">
            <div className="sheet-selector">
              {contactFile.sheets.map((sheet, index) => (
                <button 
                  key={index} 
                  className={activeSheet === index ? 'active' : ''}
                  onClick={() => setActiveSheet(index)}
                >
                  {sheet.name}
                </button>
              ))}
            </div>
            <div className="file-actions">
              <button 
                className="edit-button" 
                onClick={() => {
                  if (assessments.length === 0) {
                    generateAssessments();
                  }
                  setIsEditing(true);
                  setEditingCell(null);
                }}
                disabled={isEditing}
              >
                编辑
              </button>
              <button 
                className="save-button" 
                onClick={() => {
                  setIsEditing(false);
                  setEditingCell(null);
                  setShowTemplateModal(true);
                }}
                disabled={!isEditing}
              >
                保存
              </button>
            </div>
          </div>

          <div className="sheet-content" ref={tableRef}>
              {contactFile.sheets[activeSheet] && (
                <table className="contact-table">
                  <tbody>
                    {contactFile.sheets[activeSheet].data.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, colIndex) => {
                          let cellClass = '';
                          let isExcluded = false;
                          let actualValue = '';
                          // 正确获取元数据
                          const sheetData = contactFile.sheets[activeSheet].data;
                          if (sheetData[rowIndex] && sheetData[rowIndex].__metadata && sheetData[rowIndex].__metadata[colIndex]) {
                            const metadata = sheetData[rowIndex].__metadata[colIndex];
                            isExcluded = metadata.excluded || false;
                            actualValue = metadata.actualValue || '';
                            if (rowIndex > 0 && actualValue && actualValue.trim() !== '') {
                              cellClass = metadata.isCorrect ? 'correct' : 'incorrect';
                            }
                          }
                          return (
                            <td 
                              key={colIndex} 
                              onClick={() => handleCellEdit(rowIndex, colIndex)}
                              onContextMenu={(e) => {
                                if (isEditing) {
                                  e.preventDefault();
                                  
                                  const updatedFile = deepCopyWithMetadata(contactFile, activeSheet);
                                  const sheet = updatedFile.sheets[activeSheet];
                                  
                                  if (!sheet.data[rowIndex]) {
                                    sheet.data[rowIndex] = [];
                                  }
                                  if (!sheet.data[rowIndex].__metadata) {
                                    sheet.data[rowIndex].__metadata = {};
                                  }
                                  if (!sheet.data[rowIndex].__metadata[colIndex]) {
                                    sheet.data[rowIndex].__metadata[colIndex] = {};
                                  }
                                  
                                  const currentExcluded = !!sheet.data[rowIndex].__metadata[colIndex].excluded;
                                  sheet.data[rowIndex].__metadata[colIndex].excluded = !currentExcluded;
                                  
                                  updateContactFileAndList(updatedFile);
                                }
                              }}
                              className={`${editingCell && editingCell.row === rowIndex && editingCell.col === colIndex ? 'editing' : ''} ${cellClass} ${isExcluded ? 'excluded-cell' : ''}`}
                              title={actualValue ? 
                                `实际值: ${actualValue}` : (isExcluded ? '右击切换不考核状态' : '')}
                            >
                              {editingCell && editingCell.row === rowIndex && editingCell.col === colIndex ? (
                                <input
                                  type="text"
                                  className="edit-cell"
                                  value={cell}
                                  onChange={(e) => handleCellChange(e.target.value, rowIndex, colIndex)}
                                  autoFocus
                                />
                              ) : (
                                cell
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="export-section">
              <button onClick={() => handleExport('excel')}>导出为Excel</button>
              <button onClick={() => handleExport('csv')}>导出为CSV</button>
            </div>
          </div>

          {/* Mapping section */}
          <div className="mapping-section">
            <h3>标题栏与考核项映射</h3>
            {mappings.map((mapping, index) => (
              <div key={index} className="mapping-item">
                <input
                  type="text"
                  value={mapping.header}
                  readOnly
                  placeholder="标题栏"
                />
                <input
                  type="text"
                  value={mapping.assessmentItem}
                  onChange={(e) => handleMappingChange(index, 'assessmentItem', e.target.value)}
                  placeholder="考核项"
                />
              </div>
            ))}
            <button onClick={generateAssessments}>生成考核项</button>
          </div>

          {/* Assessment section */}
          {assessments.length > 0 && (
            <div className="assessment-section">
              <h3>考核项对比</h3>
              <table className="assessment-table">
                <thead>
                  <tr>
                    <th>考核项</th>
                    <th>预期值</th>
                    <th>实际值</th>
                    <th>结果</th>
                  </tr>
                </thead>
                <tbody>
                  {assessments.map((assessment, index) => (
                    <tr key={index} className={`${assessment.excluded ? 'excluded' : (assessment.isCorrect ? 'correct' : 'incorrect')}`}>
                      <td>
                        {assessment.itemName}
                      </td>
                      <td>{assessment.expectedValue}</td>
                      <td>
                        {assessment.excluded ? (
                          <span style={{ color: '#999' }}>不考核</span>
                        ) : (
                          <input
                            type="text"
                            value={assessment.actualValue}
                            onChange={(e) => handleActualValueChange(index, e.target.value)}
                          />
                        )}
                      </td>
                      <td>{assessment.excluded ? '-' : (assessment.isCorrect ? '正确' : '错误')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Scoring configuration */}
          <div className="scoring-config-section">
            <h3>评分配置</h3>
            <div className="scoring-config-item">
              <label>每项错误扣分: </label>
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                value={pointsDeduction}
                onChange={(e) => setPointsDeduction(parseInt(e.target.value) || 10)}
              />
            </div>
          </div>

          {/* Region section */}
          {regions.length > 0 && (
            <div className="region-section">
              <h3>区域权重分配</h3>
              {regions.map((region, index) => (
                <div key={index} className="region-item">
                  <h4>{region.name} (行 {region.startRow + 1}-{region.endRow + 1})</h4>
                  <div>
                    <label>权重 (0-1): </label>
                    <input
                      type="number"
                      min="0"
                      max="1"
                      step="0.1"
                      value={region.weight}
                      onChange={(e) => handleRegionWeightChange(index, e.target.value)}
                    />
                    <span> 得分: {region.score}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Score section */}
          <div className="score-section">
            <h3>总得分</h3>
            <div className="total-score">{totalScore.toFixed(1)}</div>
          </div>
        </>
      )}
    </div>
  );
}

export default App;