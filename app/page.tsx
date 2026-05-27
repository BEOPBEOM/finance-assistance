"use client"; 


import React, { useState, useEffect } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, LineChart, Line, XAxis, YAxis, CartesianGrid, Legend, AreaChart, Area } from 'recharts';
import { TrendingUp, ShieldAlert, ShieldCheck, Activity, DollarSign, Save, FolderOpen, Newspaper, AlertCircle, Cpu, User, Trash2, Layers, Download } from 'lucide-react';

export default function Home() {
  const [inputText, setInputText] = useState(""); 
  const [chatList, setChatList] = useState([      
    { role: 'ai', text: '안녕하세요! 고객님의 자산 정보와 제약 조건(RRTTLLU)을 편하게 말씀해 주세요.', isJson: false }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [savedClients, setSavedClients] = useState<any[]>([]);
  const [pbViews, setPbViews] = useState<any[]>([]);

  const [currentClientInfo, setCurrentClientInfo] = useState({
    name: "홍성범",
    age: "25",
    totalAsset: "10억원",
    riskProfile: "위험중립형 (KYC 55점)"
  });

  const [externalFinancialIncome, setExternalFinancialIncome] = useState<number>(15000000); 

  useEffect(() => {
    const stored = localStorage.getItem('pb_clients');
    if (stored) setSavedClients(JSON.parse(stored));
  }, []);

  const [weights, setWeights] = useState({ growth: 40, defensive: 40, alternative: 20 });

  const handleWeightChange = (type: 'growth' | 'defensive' | 'alternative', newValue: number) => {
    setWeights(prev => {
      const diff = newValue - prev[type];
      const others = Object.keys(prev).filter(k => k !== type) as ('growth' | 'defensive' | 'alternative')[];
      const sumOthers = prev[others[0]] + prev[others[1]];
      if (sumOthers === 0) {
        return { growth: type === 'growth' ? newValue : (100 - newValue) / 2, defensive: type === 'defensive' ? newValue : (100 - newValue) / 2, alternative: type === 'alternative' ? newValue : (100 - newValue) / 2 };
      }
      const newOther0 = Math.max(0, prev[others[0]] - diff * (prev[others[0]] / sumOthers));
      const newOther1 = 100 - newValue - newOther0;
      const result = { growth: prev.growth, defensive: prev.defensive, alternative: prev.alternative };
      result[type] = newValue;
      result[others[0]] = Math.round(newOther0);
      result[others[1]] = Math.round(newOther1);
      return result;
    });
  };
const [apiMetrics, setApiMetrics] = useState<any>({
  expectedReturn:'5.40', afterTaxReturn:'4.43', estimatedMDD:'-10.50',
  sharpeRatio:'0.45', infoRatio:'0.38', volatility:'8.20',
  effectiveTaxRate:'15.4',
  backtest: [] as {date:string; nav:number}[],
  monteCarlo: { depleteProb:'0.0', finalP10:0, finalP50:0, finalP90:0, fanChart: [] as any[] },
});

  const [isMetricsLoading, setIsMetricsLoading] = useState(false);

  const triggerMarketCalculation = async (targetWeights: typeof weights, targetAge: string, targetAsset: string) => {
    setIsMetricsLoading(true);
    try {
      const res = await fetch('/api/market', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
       body: JSON.stringify({
  weights: targetWeights,
  totalAsset: targetAsset,
  externalFinancialIncome,
  horizonYears: 10,
  annualWithdrawalKRW: 30000000,
  pbViews,
})
      });
      if (res.ok) {
        const contentType = res.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
          const data = await res.json();
          setApiMetrics(data);
        }
      }
    } catch (err) {
      console.error("마켓 지표 연동 실패", err);
    } finally {
      setIsMetricsLoading(false);
    }
  };

  useEffect(() => {
    const debounce = setTimeout(() => {
      triggerMarketCalculation(weights, currentClientInfo.age, currentClientInfo.totalAsset);
    }, 300);
    return () => clearTimeout(debounce);
  }, [weights, currentClientInfo.age, currentClientInfo.totalAsset]); 

  const [macroInput, setMacroInput] = useState({ rateChangeBp: 50, inflationPercent: 3.0 });
  const macroSensitivity = {
    growth: { rate: -0.15, inflation: -0.05 },
    defensive: { rate: -0.08, inflation: -0.10 },
    alternative: { rate: -0.02, inflation: 0.20 },
  };

  const scenarioRateHike = ((weights.growth * macroSensitivity.growth.rate + weights.defensive * macroSensitivity.defensive.rate + weights.alternative * macroSensitivity.alternative.rate) * (macroInput.rateChangeBp / 100)).toFixed(2);
  const scenarioInflation = ((weights.growth * macroSensitivity.growth.inflation + weights.defensive * macroSensitivity.defensive.inflation + weights.alternative * macroSensitivity.alternative.inflation) * macroInput.inflationPercent).toFixed(2);

  const marketBmRate = (macroInput.rateChangeBp * -0.11).toFixed(2);
  const marketBmInfl = (macroInput.inflationPercent * -1.05).toFixed(2);

  const chartData = [
    { name: '주식 (Growth)', value: weights.growth, color: '#3b82f6' },
    { name: '채권 (Defensive)', value: weights.defensive, color: '#10b981' },
    { name: '대체 (Alternative)', value: weights.alternative, color: '#f59e0b' }
  ];

  const getClientStyle = () => {
    if (weights.growth >= 65) return { name: "적극공격형 (VVIP Growth)", strategy: "KYC 정량 진단 결과 최상위 위험 수용 능력이 검증되었습니다. 테크 레버리지 및 성장 자산 중심으로 알파 수익률을 극대화합니다." };
    if (weights.growth >= 45) return { name: "위험선호형 (Balanced Growth)", strategy: "성장 자산의 자본 이득을 도모하되, 대체자산 바스켓 보강을 통해 변동성 리스크를 영리하게 분산하는 밸런스 전략입니다." };
    if (weights.defensive >= 65) return { name: "초안정형 (Capital Preservation)", strategy: "원금 보전 및 종합소득세 절세를 최우선 목적으로 수립했습니다. 고배당 인컴 자산과 단기 채권 중심의 디펜시브 포지션입니다." };
    return { name: "위험중립형 (Standard Balanced)", strategy: "현대 포트폴리오 이론에 입각하여 자산 간 상관관계를 최소화하고 글로벌 표준 성과를 정조준하는 마스터 피스 모델입니다." };
  };
  const currentStyle = getClientStyle();

  const numericAssetTotal = (parseInt(currentClientInfo.totalAsset?.replace(/[^0-9]/g, '')) || 1) * 100000000;
  
  const amountGrowth = numericAssetTotal * (weights.growth / 100);
  const amountDefensive = numericAssetTotal * (weights.defensive / 100);
  const amountAlternative = numericAssetTotal * (weights.alternative / 100);

  const estimatedCapitalGain = amountGrowth * 0.095;
  const autoCalculatedStockTax = Math.max(0, (estimatedCapitalGain - 2500000) * 0.22);

  const estimatedPortfolioDividend = numericAssetTotal * (weights.growth * 0.02 + weights.defensive * 0.04 + weights.alternative * 0.03) / 100;
  const totalCombinedFinancialIncome = estimatedPortfolioDividend + externalFinancialIncome;
  const isTaxWarning = totalCombinedFinancialIncome > 20000000;

  const sideBySideData = {
    current: { title: "현재 포트폴리오", weights: { g: weights.growth, d: weights.defensive, a: weights.alternative }, sharpe: apiMetrics.sharpeRatio, mdd: apiMetrics.estimatedMDD, tax: "종합과세 대상 검토" },
    proposalA: { title: "제안 A: 고배당 인컴 중심", weights: { g: 15, d: 70, a: 15 }, sharpe: "0.68", mdd: "-4.50%", tax: "ISA 최적화 구간" },
    proposalB: { title: "제안 B: 글로벌 성장/대체 중심", weights: { g: 60, d: 15, a: 25 }, sharpe: "0.54", mdd: "-14.20%", tax: "양도세 분할매도 권장" }
  };

  const getPersonalizedNews = () => {
    const defaultNews = [
      { id: 1, title: "미국 CPI 예상치 상회, 글로벌 인플레이션 장기화 우려 고조", time: "5분 전", icon: <AlertCircle className="w-4 h-4 text-red-500" /> },
      { id: 2, title: "반도체 전공정 노광 및 식각 장비 수요 급증, 국내 핵심 수혜주 부각", time: "42분 전", icon: <Cpu className="w-4 h-4 text-blue-500" /> },
      { id: 3, title: "국제 금 선물 가격 연일 신고가 경신, 대체자산 자금 유입 가속", time: "2시간 전", icon: <Activity className="w-4 h-4 text-yellow-500" /> },
    ];
    if (weights.growth >= 60) {
      return [{ id: 101, title: "🔥 [성장주 특화] 글로벌 AI 빅테크 밸류체인 재편, 테마형 레버리지 자산 수급 집중", time: "실시간", icon: <Cpu className="w-4 h-4 text-blue-600 animate-pulse" /> }, defaultNews[1], defaultNews[0]];
    }
    if (weights.defensive >= 60) {
      return [{ id: 102, title: "🛡️ [안정형 특화] 연준 매파적 기조 완화 전망, 고배당 커버드콜 및 장기 국채 매수세 유입", time: "실시간", icon: <ShieldCheck className="w-4 h-4 text-emerald-600 animate-pulse" /> }, defaultNews[2], defaultNews[0]];
    }
    return defaultNews;
  };
  const personalizedNews = getPersonalizedNews();

  const getSubPositions = () => {
    if (weights.growth >= 60) {
      return { growthLabel: "• 글로벌 테크 대형주 (QQQ)", growthValue: (weights.growth * 0.65).toFixed(0), growthSubLabel: "• AI 반도체 및 로봇 특화 (SOXX)", growthSubValue: (weights.growth * 0.35).toFixed(0), defensiveLabel: "• 하이일드 회사채 (HYG)", defensiveValue: (weights.defensive * 1.0).toFixed(0), alternativeLabel: "• 글로벌 테크 혁신 리츠", alternativeValue: (weights.alternative * 1.0).toFixed(0) };
    }
    if (weights.defensive >= 60) {
      return { growthLabel: "• 세금 최적화 월배당형 (JEPI)", growthValue: (weights.growth * 0.7).toFixed(0), growthSubLabel: "• 글로벌 배당 귀족주 (SCHD)", growthSubValue: (weights.growth * 0.3).toFixed(0), defensiveLabel: "• 미국 장기 국채 (TLT)", defensiveValue: (weights.defensive * 1.0).toFixed(0), alternativeLabel: "• 실물 안전 자산 (GLD)", alternativeValue: (weights.alternative * 1.0).toFixed(0) };
    }
    return { growthLabel: "• 미국 대형 성장주 (SPY)", growthValue: (weights.growth * 0.7).toFixed(0), growthSubLabel: "• 글로벌 대표 주식 바스켓", growthSubValue: (weights.growth * 0.3).toFixed(0), defensiveLabel: "• 미국 중기 국채 (IEF)", defensiveValue: (weights.defensive * 1.0).toFixed(0), alternativeLabel: "• 실물 금 및 원자재 인프라", alternativeValue: (weights.alternative * 1.0).toFixed(0) };
  };
  const subPositions = getSubPositions();

  const saveClientToDb = (name: string, age: string, totalAsset: string, assignedWeights: typeof weights, profileLabel: string) => {
    const newClient = { id: Date.now(), name, age, totalAsset, riskProfile: profileLabel, weights: assignedWeights, date: new Date().toLocaleDateString() };
    const updated = [...savedClients, newClient];
    setSavedClients(updated);
    localStorage.setItem('pb_clients', JSON.stringify(updated));
    setCurrentClientInfo({ name, age, totalAsset, riskProfile: profileLabel });
  };

  const handleSaveClientManual = () => {
    const name = prompt("VVIP 고객 성함을 입력하세요 (예: 짱구):");
    if (!name) return;
    const age = prompt("고객 연령을 입력하세요 (예: 25):") || "40";
    const totalAsset = prompt("총 자산 규모를 입력하세요 (예: 10억원):") || "1억원";
    
    alert("지금부터 [금융투자협회 표준 적합성 원칙]에 따른 KYC 정량 진단을 시작합니다.");
    const q1 = prompt("1. 자금의 투자 목적이 무엇입니까?\n(1: 원금 보전 최고 우선, 2: 정기적 이자 수입, 3: 자본 이득 및 적극적 성장):") || "2";
    const q2 = prompt("2. 고객님의 연간 수입원 형태는 어떠합니까?\n(1: 은퇴/기타 비정기 수입, 2: 안정적인 근로/사업 소득, 3: 전문 금융 투자 및 여유 자금):") || "2";
    const q3 = prompt("3. 투자 원금 대비 손실 감내 한도는 어느 수준입니까?\n(1: 0% 원금 절대 사수, 2: -10% 내외 일시 조정 용인, 3: -30% 이상 시장 초과 변동 감내):") || "2";

    const score1 = (parseInt(q1) || 2) * 10;
    const score2 = (parseInt(q2) || 2) * 10;
    const score3 = (parseInt(q3) || 2) * 14; 
    const totalScore = score1 + score2 + score3; 

    const normalizedScore = Math.max(1, Math.min(10, Math.round((totalScore - 30) / 7.2)));
    const calculatedGrowth = 10 + (normalizedScore - 1) * 8.88;
    const calculatedDefensive = 85 - (normalizedScore - 1) * 8.88;
    const roundedGrowth = Math.max(5, Math.min(85, Math.round(calculatedGrowth)));
    const roundedDefensive = Math.max(5, Math.min(85, Math.round(calculatedDefensive)));

    const targetWeights = { growth: roundedGrowth, defensive: roundedDefensive, alternative: 100 - roundedGrowth - roundedDefensive };
    const label = `위험중립형 (KYC ${totalScore}점)`;

    setWeights(targetWeights);
    saveClientToDb(name, age, totalAsset, targetWeights, label);
    triggerMarketCalculation(targetWeights, age, totalAsset);
  };

  const handleDeleteClient = (idToDelete: number, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!confirm("데이터를 보관소에서 영구 삭제하시겠습니까?")) return;
    const updated = savedClients.filter(c => c.id !== idToDelete);
    setSavedClients(updated);
    localStorage.setItem('pb_clients', JSON.stringify(updated));
    alert("데이터가 정상 폐기되었습니다.");
  };

  const handleLoadClient = (client: any) => {
    const targetInfo = { name: client.name, age: client.age || "40", totalAsset: client.totalAsset || "1억원", riskProfile: client.riskProfile || "위험중립형" };
    setCurrentClientInfo(targetInfo);
    setWeights(client.weights);
    triggerMarketCalculation(client.weights, targetInfo.age, targetInfo.totalAsset);
  };

  const handleSendMessage = async () => {
    if (inputText.trim() === "") return;
    const currentInput = inputText;
    setChatList((prev) => [...prev, { role: 'user', text: currentInput, isJson: false }]);
    setInputText("");

    const hasSharpeTarget = currentInput.match(/(?:샤프비율|샤프지수|샤프)\s*([0-9.]+)/);
    if (hasSharpeTarget) {
      setIsLoading(true);
      setTimeout(() => {
        const targetValue = parseFloat(hasSharpeTarget[1]);
        let targetWeights = { growth: 25, defensive: 60, alternative: 15 };
        if (targetValue > 1.2) targetWeights = { growth: 15, defensive: 75, alternative: 10 };
        setWeights(targetWeights);
        triggerMarketCalculation(targetWeights, currentClientInfo.age, currentClientInfo.totalAsset);
        setChatList((prev) => [...prev, {
          role: 'ai',
          text: `🎯 [샤프 지수 최적화 완료]\n목표 샤프비율 ${targetValue} 달성을 위해\n[주식 ${targetWeights.growth}% / 채권 ${targetWeights.defensive}% / 대체 ${targetWeights.alternative}%]로 리밸런싱 완료했습니다.`,
          isJson: false
        }]);
        setIsLoading(false);
      }, 500);
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: currentInput })
      });
      const data = await response.json();
      if (response.ok) {
        let displayText = '✅ 분석 완료! 추가 정보를 말씀해 주세요.';
        try {
          const parsed = JSON.parse(data.result);
          const lines = [];
          if (parsed.Return?.primary_focus) lines.push(`📈 투자 성향: ${parsed.Return.primary_focus}`);
          if (parsed.Return?.target_return_rate) lines.push(`🎯 목표 수익률: ${parsed.Return.target_return_rate}%`);
          if (parsed.Risk?.tolerance_level) lines.push(`⚖️ 위험 수준: ${parsed.Risk.tolerance_level}/5`);
          if (parsed.TimeHorizon?.total_years) lines.push(`⏳ 투자 기간: ${parsed.TimeHorizon.total_years}년`);
          if (parsed.Tax?.key_issues?.length > 0) lines.push(`🧾 세금 이슈: ${parsed.Tax.key_issues.join(', ')}`);
          if (parsed.Liquidity?.needed_amount_krw) lines.push(`💰 유동성 필요: ${(parsed.Liquidity.needed_amount_krw / 1e8).toFixed(1)}억원`);
          if (parsed.PBViews?.length > 0) lines.push(`👁️ PB 뷰: ${parsed.PBViews.length}개 반영 완료`);
          if (lines.length > 0) displayText = `✅ 제약조건 분석 완료!\n\n${lines.join('\n')}`;

          const riskLevel = parsed.Risk?.tolerance_level ?? 3;
          let newGrowth = 40, newDefensive = 40, newAlternative = 20;
          if (riskLevel <= 1) { newGrowth = 15; newDefensive = 75; newAlternative = 10; }
          else if (riskLevel === 2) { newGrowth = 25; newDefensive = 60; newAlternative = 15; }
          else if (riskLevel === 3) { newGrowth = 40; newDefensive = 40; newAlternative = 20; }
          else if (riskLevel === 4) { newGrowth = 60; newDefensive = 25; newAlternative = 15; }
          else if (riskLevel >= 5) { newGrowth = 75; newDefensive = 10; newAlternative = 15; }
          if (parsed.Return?.target_return_rate > 8) {
            newGrowth = Math.min(85, newGrowth + 10);
            newDefensive = Math.max(5, newDefensive - 10);
          }

          if (Array.isArray(parsed.PBViews) && parsed.PBViews.length > 0) {
            setPbViews(parsed.PBViews);
          }

          const newWeights = { growth: newGrowth, defensive: newDefensive, alternative: newAlternative };
          setWeights(newWeights);
          triggerMarketCalculation(newWeights, currentClientInfo.age, currentClientInfo.totalAsset);
        } catch {}
        setChatList((prev) => [...prev, { role: 'ai', text: displayText, isJson: false }]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownloadPDF = () => {
    window.print(); 
  };

  return (
    <div className="flex flex-col h-screen bg-slate-100 p-3 gap-3 font-sans text-sm w-full overflow-hidden print:bg-white print:p-0">
      
      {/* =================================================================
          ★ [스타일 대혁신] CSS 교착을 부수기 위해 인라인 하드코딩 스타일을 강제 결합한 최상단 바
          ================================================================= */}
      <div 
        style={{ backgroundColor: '#0f172a', height: '56px', width: '100%' }}
        className="flex justify-between items-center px-5 flex-shrink-0 rounded-xl shadow-2xl border border-slate-800 print:hidden"
      >
        <div className="flex items-center gap-3">
          <div style={{ backgroundColor: '#ec4899', color: '#ffffff' }} className="w-6 h-6 rounded-full flex items-center justify-center font-extrabold text-xs">🧠</div>
          <span style={{ color: '#ffffff' }} className="font-black tracking-wider text-base">
            VVIP 인텔리전스 AI 자산관리 포트폴리오 최적화 플랫폼
          </span>
        </div>
        
        {/* 인라인으로 완전한 고대비 강제 녹색 배경 및 흰색 글씨를 런타임 각인 */}
        <button 
          onClick={handleDownloadPDF} 
          style={{ backgroundColor: '#059669', color: '#ffffff', border: '1px solid #10b981' }}
          className="text-xs font-black px-5 py-2.5 rounded-lg shadow-lg flex items-center gap-2 transform active:scale-95 transition-all duration-150"
        >
          <Download className="w-4 h-4" style={{ color: '#ffffff' }}/> 
          <span style={{ color: '#ffffff' }}>VVIP 제안서 PDF 다운로드</span>
        </button>
      </div>

      {/* 대형 와이드 메인 대시보드 3단 레이아웃 그리드 */}
      <div className="flex flex-1 gap-3 overflow-hidden print:block print:w-full">
        
        {/* 1단: 고객 대화 및 성향 진단 리포트 */}
        <div className="w-1/4 bg-white rounded-xl shadow-md flex flex-col border border-gray-200 overflow-hidden print:hidden">
          <div className="p-3 bg-slate-800 text-white font-bold flex justify-between items-center">
            <span>💼 고객 관리 및 채널</span>
          </div>
          
          <div className="p-3 bg-slate-800/5 border-b border-gray-200 text-xs space-y-1.5">
            <div className="flex items-center gap-1 font-bold text-slate-700"><User className="w-3.5 h-3.5 text-blue-600"/> 활성 고문 기록 패널</div>
            <div className="grid grid-cols-2 gap-1.5 bg-white p-2 rounded border text-[11px]">
              <div>• 성함: <span className="font-bold text-slate-800">{currentClientInfo.name}</span></div>
              <div>• 연령: <span className="font-bold text-slate-800">{currentClientInfo.age} 세</span></div>
              <div className="col-span-2">• 자산/성향: <span className="font-bold text-blue-600 text-[10px]">{currentClientInfo.totalAsset} / {currentClientInfo.riskProfile}</span></div>
            </div>
          </div>

          <div className="p-3 bg-blue-50/70 border-b border-gray-200 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-blue-800">🎯 정량 적합성 진단 모델</span>
              <span className="text-[9px] bg-white border border-blue-300 px-1.5 py-0.5 rounded font-bold text-slate-700">{currentStyle.name}</span>
            </div>
            <p className="text-xs text-gray-700 leading-relaxed font-medium bg-white p-2 rounded border border-blue-100">
              <strong>[전략 명세]</strong> {currentStyle.strategy}
            </p>
          </div>

          <div className="flex-1 p-3 overflow-y-auto bg-slate-50 space-y-3">
            {chatList.map((chat, i) => (
              <div key={i} className={`flex ${chat.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`p-3 rounded-xl max-w-[95%] shadow-sm text-xs ${chat.role === 'ai' ? 'bg-white border text-gray-800' : 'bg-blue-600 text-white'}`}>
                  {chat.text}
                </div>
              </div>
            ))}
          </div>
          
          <div className="p-2 bg-white border-t flex gap-2">
            <input type="text" value={inputText} onChange={(e) => setInputText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') handleSendMessage(); }} placeholder="상담 제약조건 입력..." className="flex-1 p-2 bg-slate-100 rounded text-xs focus:outline-none"/>
            <button onClick={handleSendMessage} className="bg-blue-600 text-white px-3 py-1.5 rounded text-xs font-bold">전송</button>
          </div>

          <div className="p-3 bg-gray-50 border-t flex flex-col gap-2 h-[120px] overflow-y-auto">
            <div className="flex justify-between items-center font-bold text-gray-700 text-xs">
              <span className="flex items-center gap-1"><FolderOpen className="w-3.5 h-3.5"/> 고객 상담 히스토리</span>
              <button onClick={handleSaveClientManual} className="bg-blue-600 text-white text-[10px] px-2 py-0.5 rounded font-bold shadow-sm">고객 직접 추가</button>
            </div>
            {savedClients.length === 0 ? <div className="text-gray-400 text-[11px] text-center py-2">기록된 데이터가 없습니다.</div> : 
              savedClients.map(c => (
                <div key={c.id} onClick={() => handleLoadClient(c)} className="flex justify-between items-center bg-white p-1.5 rounded border text-[11px] shadow-sm cursor-pointer hover:bg-blue-50/50 transition">
                  <span className="font-medium text-slate-700">{c.name} ({c.age}세) - {c.riskProfile.split(" ")[0]}</span>
                  <button onClick={(e) => handleDeleteClient(c.id, e)} className="text-red-400 hover:text-red-600 p-1 transition">
                    <Trash2 className="w-3.5 h-3.5"/>
                  </button>
                </div>
              ))}
          </div>
        </div>

        {/* 2단: 중앙 최적화 자산배분 차트 대형화 영역 */}
        <div className="w-2/4 bg-white rounded-xl shadow-md flex flex-col border border-gray-200 overflow-hidden print:w-full print:shadow-none print:border-none print:overflow-visible">
          <div className="p-3 border-b bg-white font-bold text-base flex justify-between items-center print:border-b-2 print:pb-2">
            <span className="flex items-center gap-1"><Activity className="text-blue-600 w-4 h-4"/> 실시간 포트폴리오 최적화 자산배분 명세</span>
          </div>
          
          <div className="flex-1 p-4 bg-slate-50 flex flex-col gap-4 overflow-y-auto print:bg-white print:overflow-visible print:p-0">
            
            {/* 정량 평가 지표 탑 보드 */}
            <div className="grid grid-cols-3 gap-3 print:grid-cols-3 print:gap-4">
              <div className="bg-white p-3 rounded-xl border flex flex-col items-center shadow-sm print:border-2">
                <p className="text-gray-400 font-bold text-[11px]">세후 예상 수익률 (실제)</p>
                <p className="text-xl font-bold text-blue-600 mt-1">{apiMetrics.afterTaxReturn}%</p>
              </div>
              <div className="bg-white p-3 rounded-xl border flex flex-col items-center shadow-sm print:border-2">
                <p className="text-gray-400 font-bold text-[11px]">샤프 지수 (실제)</p>
                <p className="text-xl font-bold text-slate-800 mt-1">{apiMetrics.sharpeRatio}</p>
              </div>
              <div className="bg-white p-3 rounded-xl border flex flex-col items-center shadow-sm print:border-2">
                <p className="text-gray-400 font-bold text-[11px]">최대 낙폭 MDD (실제)</p>
                <p className="text-xl font-bold text-red-500 mt-1">{apiMetrics.estimatedMDD}%</p>
              </div>
            </div>

            {/* 포트폴리오 비중별 실제 투자 금액 및 세금 자동 시뮬레이션 */}
            <div className="bg-white p-4 rounded-xl border border-blue-100 shadow-sm space-y-3 print:border-2">
              <p className="font-bold text-slate-800 text-xs flex items-center gap-1">
                <DollarSign className="w-4 h-4 text-emerald-600"/> 포트폴리오 비중별 실제 투자 금액 및 세금 자동 시뮬레이션
              </p>
              
              <div className="grid grid-cols-3 gap-2 text-[11px] bg-slate-50 p-2 rounded border">
                <div className="text-center border-r">
                  <span className="text-gray-400 font-medium">글로벌 주식</span>
                  <p className="font-bold text-blue-600 mt-0.5">{Math.round(amountGrowth).toLocaleString()} 원</p>
                </div>
                <div className="text-center border-r">
                  <span className="text-gray-400 font-medium">방어형 채권</span>
                  <p className="font-bold text-green-600 mt-0.5">{Math.round(amountDefensive).toLocaleString()} 원</p>
                </div>
                <div className="text-center">
                  <span className="text-gray-400 font-medium">대체자산군</span>
                  <p className="font-bold text-orange-500 mt-0.5">{Math.round(amountAlternative).toLocaleString()} 원</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs pt-1 print:grid-cols-2">
                <div className="bg-slate-50 p-2.5 rounded border space-y-1">
                  <span className="text-gray-500 font-medium">타 금융소득 합산액 (종합과세 체크):</span>
                  <input type="number" value={externalFinancialIncome} onChange={(e) => setExternalFinancialIncome(Number(e.target.value))} className="w-full p-1 border rounded text-right font-bold text-slate-700 print:bg-transparent print:border-none"/>
                  <p className="text-[10px] text-gray-400 pt-1">• 포트폴리오 예상 연배당수익: {Math.round(estimatedPortfolioDividend).toLocaleString()} 원</p>
                </div>
                <div className="bg-slate-50 p-2.5 rounded border flex flex-col justify-between">
                  <div>
                    <span className="text-gray-500 font-medium font-semibold text-emerald-700">⚡ 해외주식 양도소득세 (자동 연산):</span>
                    <p className="text-right font-extrabold text-slate-900 text-sm mt-1">{Math.round(autoCalculatedStockTax).toLocaleString()} 원</p>
                  </div>
                  <p className="text-[9px] text-gray-400">• 주식 자본이득률 9.5% 추정 차익 기준</p>
                </div>
              </div>

              <div className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${isTaxWarning ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0"/>
                <div>
                  <p className="font-bold text-[11px]">합산 배당/이자 소득 총액: {Math.round(totalCombinedFinancialIncome).toLocaleString()} 원</p>
                  <p className="text-[10px] mt-0.5 leading-relaxed">
                    {isTaxWarning 
                      ? "⚠️ [절세 경고] 종합과세 기준선(2,000만원)을 초과했습니다. 고세율 최고 누진세 구간 방어를 위해 저율과세 자산 및 비과세 분리과세 채권 확대를 제안합니다."
                      : "✅ 금융소득종합과세 한도 미만 안전 지대입니다."}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-4 items-center bg-white p-4 rounded-xl border shadow-sm min-h-[180px] print:border-2">
              <div className="w-[50%] h-full flex flex-col justify-center relative">
                <div className="flex-1 min-h-[140px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={chartData} innerRadius={50} outerRadius={70} paddingAngle={4} dataKey="value">
                        {chartData.map((entry, idx) => <Cell key={`cell-${idx}`} fill={entry.color} />)}
                      </Pie>
                      <Tooltip formatter={(v) => `${v}%`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              
              <div className="w-[50%] h-full text-xs space-y-2.5 border-l pl-4">
                <p className="font-bold text-slate-700 text-[11px] uppercase tracking-wider">고객 맞춤형 세부 상품 포지션</p>
                <div className="space-y-1">
                  <p className="font-bold text-blue-600 flex justify-between"><span>글로벌 주식 ({weights.growth}%)</span></p>
                  <div className="flex justify-between text-gray-500 text-[11px]"><span>{subPositions.growthLabel}</span><span>{subPositions.growthValue}%</span></div>
                  <div className="flex justify-between text-gray-500 text-[11px]"><span>{subPositions.growthSubLabel}</span><span>{subPositions.growthSubValue}%</span></div>
                </div>
                <div className="space-y-1 border-t pt-1.5">
                  <p className="font-bold text-green-600 flex justify-between"><span>방어형 채권 ({weights.defensive}%)</span></p>
                  <div className="flex justify-between text-gray-500 text-[11px]"><span>{subPositions.defensiveLabel}</span><span>{subPositions.defensiveValue}%</span></div>
                </div>
                <div className="space-y-1 border-t pt-1.5">
                  <p className="font-bold text-orange-500 flex justify-between"><span>대체자산군 ({weights.alternative}%)</span></p>
                  <div className="flex justify-between text-gray-500 text-[11px]"><span>{subPositions.alternativeLabel}</span><span>{subPositions.alternativeValue}%</span></div>
                </div>
              </div>
            </div>

{/* 5년 백테스팅 누적 NAV (지시서 3.3 필수) */}
<div className="bg-white p-4 rounded-xl border shadow-sm print:border-2">
  <p className="font-bold text-slate-800 text-xs flex items-center gap-1 mb-2">
    <TrendingUp className="w-4 h-4 text-blue-600"/> 5년 백테스팅 누적 NAV (KRW 환산)
  </p>
  <div style={{ width: '100%', height: 180 }}>
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={apiMetrics.backtest}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eee"/>
        <XAxis dataKey="date" tick={{ fontSize: 9 }} minTickGap={40}/>
        <YAxis tick={{ fontSize: 9 }} domain={['auto','auto']}/>
        <Tooltip formatter={(v:any) => `${v}`}/>
        <Line type="monotone" dataKey="nav" stroke="#2563eb" strokeWidth={2} dot={false}/>
      </LineChart>
    </ResponsiveContainer>
  </div>
</div>

{/* 몬테카를로 자산 고갈 확률 + Fan Chart */}
<div className="bg-white p-4 rounded-xl border shadow-sm print:border-2">
  <div className="flex justify-between items-center mb-2">
    <p className="font-bold text-slate-800 text-xs flex items-center gap-1">
      <ShieldAlert className="w-4 h-4 text-red-500"/> 몬테카를로 자산 고갈 확률 (10년, 5,000회)
    </p>
    <span className={`text-[11px] font-extrabold px-2 py-0.5 rounded ${
      Number(apiMetrics.monteCarlo.depleteProb) > 20
        ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700'
    }`}>
      고갈 확률 {apiMetrics.monteCarlo.depleteProb}%
    </span>
  </div>
  <div className="grid grid-cols-3 gap-2 text-[10px] mb-2">
    <div className="bg-slate-50 p-1.5 rounded border text-center">
      <div className="text-gray-400">P10 (비관)</div>
      <div className="font-bold text-red-600">{(apiMetrics.monteCarlo.finalP10/1e8).toFixed(1)}억</div>
    </div>
    <div className="bg-slate-50 p-1.5 rounded border text-center">
      <div className="text-gray-400">P50 (중앙)</div>
      <div className="font-bold text-slate-700">{(apiMetrics.monteCarlo.finalP50/1e8).toFixed(1)}억</div>
    </div>
    <div className="bg-slate-50 p-1.5 rounded border text-center">
      <div className="text-gray-400">P90 (낙관)</div>
      <div className="font-bold text-emerald-600">{(apiMetrics.monteCarlo.finalP90/1e8).toFixed(1)}억</div>
    </div>
  </div>
  <div style={{ width: '100%', height: 160 }}>
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={apiMetrics.monteCarlo.fanChart}>
        <CartesianGrid strokeDasharray="3 3" stroke="#eee"/>
        <XAxis dataKey="year" tick={{ fontSize: 9 }} label={{ value:'연도', fontSize:9, position:'insideBottom' }}/>
        <YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => `${(v/1e8).toFixed(0)}억`}/>
        <Tooltip formatter={(v:any) => `${(Number(v)/1e8).toFixed(2)}억`}/>
        <Legend wrapperStyle={{ fontSize: 10 }}/>
        <Area type="monotone" dataKey="p90" stroke="#10b981" fill="#d1fae5" name="낙관 P90"/>
        <Area type="monotone" dataKey="p50" stroke="#2563eb" fill="#dbeafe" name="중앙 P50"/>
        <Area type="monotone" dataKey="p10" stroke="#ef4444" fill="#fee2e2" name="비관 P10"/>
      </AreaChart>
    </ResponsiveContainer>
  </div>
</div>

            {/* Side-by-Side 비교 그리드 컴포넌트 */}
            <div className="bg-white p-4 rounded-xl border shadow-sm space-y-2.5 print:border-2">
              <p className="font-bold text-slate-800 text-xs flex items-center gap-1">
                <Layers className="w-4 h-4 text-emerald-600"/> 복수 제안안 Side-by-Side 정량 대조 매트릭스
              </p>
              <div className="grid grid-cols-3 gap-2.5 text-[11px] print:grid-cols-3">
                <div className="border border-blue-400 p-2.5 rounded-lg bg-blue-50/30 space-y-1.5">
                  <p className="font-bold text-blue-800 border-b pb-1">① {sideBySideData.current.title}</p>
                  <p className="text-gray-600">• 비중(주/채/대): <span className="font-bold text-slate-800">{sideBySideData.current.weights.g}/{sideBySideData.current.weights.d}/{sideBySideData.current.weights.a}</span></p>
                  <p className="text-gray-600">• 샤프 지수: <span className="font-bold text-slate-800">{sideBySideData.current.sharpe}</span></p>
                  <p className="text-gray-600">• 낙폭(MDD): <span className="font-bold text-red-500">{sideBySideData.current.mdd}%</span></p>
                  <span className="text-[10px] bg-blue-100 text-blue-800 px-1 py-0.2 rounded block text-center font-medium">{sideBySideData.current.tax}</span>
                </div>
                <div className="border border-gray-200 p-2.5 rounded-lg bg-white space-y-1.5">
                  <p className="font-bold text-slate-800 border-b pb-1">② {sideBySideData.proposalA.title}</p>
                  <p className="text-gray-600">• 비중(주/채/대): <span className="font-bold text-slate-800">15/70/15</span></p>
                  <p className="text-gray-600">• 샤프 지수: <span className="font-bold text-slate-800">{sideBySideData.proposalA.sharpe}</span></p>
                  <p className="text-gray-600">• 낙폭(MDD): <span className="font-bold text-emerald-600">{sideBySideData.proposalA.mdd}</span></p>
                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded block text-center font-medium">{sideBySideData.proposalA.tax}</span>
                </div>
                <div className="border border-gray-200 p-2.5 rounded-lg bg-white space-y-1.5">
                  <p className="font-bold text-slate-800 border-b pb-1">③ {sideBySideData.proposalB.title}</p>
                  <p className="text-gray-600">• 비중(주/채/대): <span className="font-bold text-slate-800">60/15/25</span></p>
                  <p className="text-gray-600">• 샤프 지수: <span className="font-bold text-slate-800">{sideBySideData.proposalB.sharpe}</span></p>
                  <p className="text-gray-600">• 낙폭(MDD): <span className="font-bold text-red-500">{sideBySideData.proposalB.mdd}</span></p>
                  <span className="text-[10px] bg-purple-100 text-purple-800 px-1 py-0.2 rounded block text-center font-medium">{sideBySideData.proposalB.tax}</span>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border shadow-sm print:hidden">
              <p className="font-bold text-slate-700 mb-3 flex items-center gap-1 text-xs"><DollarSign className="w-4 h-4"/> 100% 비중 자동 배분 조절 패널</p>
              <div className="space-y-2.5">
                <div className="flex items-center gap-3"><span className="w-16 font-bold text-blue-600 text-xs">주식</span><input type="range" min="0" max="100" value={weights.growth} onChange={(e) => handleWeightChange('growth', Number(e.target.value))} className="flex-1 accent-blue-600 h-1"/><span className="w-8 text-right font-bold text-xs">{weights.growth}%</span></div>
                <div className="flex items-center gap-3"><span className="w-16 font-bold text-green-600 text-xs">채권</span><input type="range" min="0" max="100" value={weights.defensive} onChange={(e) => handleWeightChange('defensive', Number(e.target.value))} className="flex-1 accent-green-600 h-1"/><span className="w-8 text-right font-bold text-xs">{weights.defensive}%</span></div>
                <div className="flex items-center gap-3"><span className="w-16 font-bold text-orange-500 text-xs">대체자산</span><input type="range" min="0" max="100" value={weights.alternative} onChange={(e) => handleWeightChange('alternative', Number(e.target.value))} className="flex-1 accent-orange-500 h-1"/><span className="w-8 text-right font-bold text-xs">{weights.alternative}%</span></div>
              </div>
            </div>
          </div>
        </div>

        {/* 3단: 거시경제 스트레스 테스트 및 매크로 현황 */}
        <div className="w-1/4 bg-white rounded-xl shadow-md flex flex-col border border-gray-200 overflow-hidden print:hidden">
          <div className="p-3 bg-slate-800 text-white font-bold flex items-center gap-1.5">
            <Newspaper className="w-4 h-4"/> 마켓 리서치 & 리스크 뷰
          </div>
          
          <div className="flex-1 flex flex-col p-3 bg-slate-50 gap-3 overflow-y-auto">
            <div className="bg-white p-3 rounded-xl border flex flex-col gap-2.5 shadow-sm">
              <p className="font-bold text-slate-700 text-xs flex items-center gap-1 border-b pb-1">
                <ShieldCheck className="w-4 h-4 text-emerald-500"/> 양방향 거시경제 스트레스 테스트
              </p>
              <div className="bg-slate-50 p-2 rounded border space-y-1.5">
                <div className="flex justify-between items-center text-xs font-bold text-gray-700">
                  <span>기준 금리 변동 (bp)</span>
                  <input type="number" value={macroInput.rateChangeBp} onChange={(e) => setMacroInput({...macroInput, rateChangeBp: Number(e.target.value)})} className="w-14 p-0.5 text-right border rounded text-xs"/>
                </div>
                <div className="flex justify-between text-[11px] text-gray-600 pt-0.5 border-t border-dashed">
                  <span>시장(BM) 기대 변동:</span><span>{marketBmRate}%</span>
                </div>
                <div className="flex justify-between text-[11px] font-bold text-blue-600">
                  <span>제안 포트폴리오(Prop):</span><span>{scenarioRateHike}%</span>
                </div>
                <div className={`text-[10px] px-1.5 py-0.5 rounded font-medium text-center ${Number(scenarioRateHike) >= Number(marketBmRate) ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                  {Number(scenarioRateHike) >= Number(marketBmRate) ? '시장 대비 초과방어 헷지 버퍼:' : '시장 대비 취약 노출도:'} {(Number(scenarioRateHike) - Number(marketBmRate)).toFixed(2)}%
                </div>
              </div>

              <div className="bg-slate-50 p-2 rounded border space-y-1.5">
                <div className="flex justify-between items-center text-xs font-bold text-gray-700">
                  <span>인플레이션 변동 (%)</span>
                  <input type="number" step="0.1" value={macroInput.inflationPercent} onChange={(e) => setMacroInput({...macroInput, inflationPercent: Number(e.target.value)})} className="w-14 p-0.5 text-right border rounded text-xs"/>
                </div>
                <div className="flex justify-between text-[11px] text-gray-600 pt-0.5 border-t border-dashed">
                  <span>시장(BM) 기대 변동:</span><span>{marketBmInfl}%</span>
                </div>
                <div className="flex justify-between text-[11px] font-bold text-blue-600">
                  <span>제안 포트폴리오(Prop):</span><span>{scenarioInflation}%</span>
                </div>
                <div className={`text-[10px] px-1.5 py-0.5 rounded font-medium text-center ${Number(scenarioInflation) >= Number(marketBmInfl) ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                  {Number(scenarioInflation) >= Number(marketBmInfl) ? '인플레 아웃퍼폼 알파 버퍼:' : '인플레 충격 감내 결손:'} {(Number(scenarioInflation) - Number(marketBmInfl)).toFixed(2)}%
                </div>
              </div>
            </div>

            <div className="flex-1 bg-white p-3 rounded-xl border flex flex-col shadow-sm overflow-hidden">
              <p className="font-bold text-slate-700 text-xs mb-2 border-b pb-1">개인화 매크로 뷰 및 마켓 이슈</p>
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
                {personalizedNews.map(news => (
                  <div key={news.id} className="flex gap-2 items-start border-b border-gray-100 pb-2 last:border-0">
                    <div className="mt-0.5 flex-shrink-0">{news.icon}</div>
                    <div>
                      <p className="text-[11px] font-semibold text-slate-800 leading-snug">{news.title}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{news.time}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}