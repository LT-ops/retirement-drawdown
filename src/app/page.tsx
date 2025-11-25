'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Calculator, TrendingUp, DollarSign, PiggyBank, Target, AlertTriangle, CheckCircle } from 'lucide-react';

interface RetirementInputs {
  currentAge: number;
  retirementAge: number;
  lifeExpectancy: number;
  currentRRSP: number;
  currentTFSA: number;
  currentNonRegistered: number;
  annualContribution: number;
  expectedReturn: number;
  inflationRate: number;
  desiredAnnualIncome: number;
  cppMonthly: number;
  oasMonthly: number;
  pensionIncome: number;
}

interface ProjectionYear {
  age: number;
  year: number;
  startingValue: number;
  contributions: number;
  returns: number;
  withdrawals: number;
  endingValue: number;
  taxableIncome: number;
  taxPaid: number;
  netIncome: number;
}

export default function RetirementDrawdownCalculator() {
  const [inputs, setInputs] = useState<RetirementInputs>({
    currentAge: 45,
    retirementAge: 65,
    lifeExpectancy: 95,
    currentRRSP: 500000,
    currentTFSA: 100000,
    currentNonRegistered: 200000,
    annualContribution: 20000,
    expectedReturn: 6,
    inflationRate: 2.5,
    desiredAnnualIncome: 60000,
    cppMonthly: 700,
    oasMonthly: 700,
    pensionIncome: 0
  });

  const [projection, setProjection] = useState<ProjectionYear[]>([]);
  const [isCalculating, setIsCalculating] = useState(false);
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  const calculateFederalTax = (income: number) => {
    // 2024 Canadian federal tax brackets
    const brackets = [
      { max: 55867, rate: 0.15 },
      { max: 111733, rate: 0.205 },
      { max: 173205, rate: 0.26 },
      { max: 246752, rate: 0.29 },
      { max: Infinity, rate: 0.33 }
    ];

    let tax = 0;
    let remainingIncome = income;
    let previousMax = 0;

    for (const bracket of brackets) {
      if (remainingIncome <= 0) break;
      
      const taxableInBracket = Math.min(remainingIncome, bracket.max - previousMax);
      tax += taxableInBracket * bracket.rate;
      remainingIncome -= taxableInBracket;
      previousMax = bracket.max;
    }

    return tax;
  };

  const calculateProvincialTax = (income: number, province: string = 'ON') => {
    // Ontario provincial tax (simplified)
    const brackets = [
      { max: 51446, rate: 0.0505 },
      { max: 102894, rate: 0.0915 },
      { max: 150000, rate: 0.1116 },
      { max: 220000, rate: 0.1216 },
      { max: Infinity, rate: 0.1316 }
    ];

    let tax = 0;
    let remainingIncome = income;
    let previousMax = 0;

    for (const bracket of brackets) {
      if (remainingIncome <= 0) break;
      
      const taxableInBracket = Math.min(remainingIncome, bracket.max - previousMax);
      tax += taxableInBracket * bracket.rate;
      remainingIncome -= taxableInBracket;
      previousMax = bracket.max;
    }

    return tax;
  };

  const calculateProjection = () => {
    setIsCalculating(true);
    const results: ProjectionYear[] = [];
    
    let rrsp = inputs.currentRRSP;
    let tfsa = inputs.currentTFSA;
    let nonRegistered = inputs.currentNonRegistered;
    
    const yearsToRetirement = inputs.retirementAge - inputs.currentAge;
    const yearsInRetirement = inputs.lifeExpectancy - inputs.retirementAge;

    // Guard against invalid age configuration
    if (yearsToRetirement <= 0 || yearsInRetirement <= 0) {
      setProjection([]);
      setIsCalculating(false);
      return;
    }
    
    // Accumulation phase
    for (let age = inputs.currentAge; age < inputs.retirementAge; age++) {
      const year = age - inputs.currentAge;
      
      // Add contributions
      rrsp += inputs.annualContribution * 0.6; // 60% to RRSP
      tfsa += inputs.annualContribution * 0.4; // 40% to TFSA
      
      // Apply returns
      rrsp *= (1 + inputs.expectedReturn / 100);
      tfsa *= (1 + inputs.expectedReturn / 100);
      nonRegistered *= (1 + inputs.expectedReturn / 100);
      
      const totalValue = rrsp + tfsa + nonRegistered;
      
      results.push({
        age,
        year,
        startingValue: year === 0 ? inputs.currentRRSP + inputs.currentTFSA + inputs.currentNonRegistered : results[year - 1].endingValue,
        contributions: inputs.annualContribution,
        returns: totalValue - (rrsp - inputs.annualContribution * 0.6) - (tfsa - inputs.annualContribution * 0.4) - nonRegistered,
        withdrawals: 0,
        endingValue: totalValue,
        taxableIncome: 0,
        taxPaid: 0,
        netIncome: 0
      });
    }
    
    // Retirement phase
    for (let age = inputs.retirementAge; age <= inputs.lifeExpectancy; age++) {
      const year = age - inputs.currentAge;
      const previousYear = results[year - 1] ?? results[results.length - 1];
      
      // Calculate required withdrawal
      const governmentBenefits = (inputs.cppMonthly + inputs.oasMonthly) * 12;
      const requiredWithdrawal = Math.max(0, inputs.desiredAnnualIncome - governmentBenefits - inputs.pensionIncome);
      
      // Adjust for inflation
      const inflationAdjustedWithdrawal = requiredWithdrawal * Math.pow(1 + inputs.inflationRate / 100, year - yearsToRetirement);
      
      // Withdrawal strategy (RRSP first, then Non-registered, then TFSA)
      let rrspWithdrawal = 0;
      let nonRegisteredWithdrawal = 0;
      let tfsaWithdrawal = 0;
      
      let remainingWithdrawal = inflationAdjustedWithdrawal;
      
      // Withdraw from RRSP first
      if (rrsp > 0 && remainingWithdrawal > 0) {
        rrspWithdrawal = Math.min(rrsp, remainingWithdrawal);
        rrsp -= rrspWithdrawal;
        remainingWithdrawal -= rrspWithdrawal;
      }
      
      // Then from non-registered
      if (nonRegistered > 0 && remainingWithdrawal > 0) {
        nonRegisteredWithdrawal = Math.min(nonRegistered, remainingWithdrawal);
        nonRegistered -= nonRegisteredWithdrawal;
        remainingWithdrawal -= nonRegisteredWithdrawal;
      }
      
      // Finally from TFSA (tax-free)
      if (tfsa > 0 && remainingWithdrawal > 0) {
        tfsaWithdrawal = Math.min(tfsa, remainingWithdrawal);
        tfsa -= tfsaWithdrawal;
        remainingWithdrawal -= tfsaWithdrawal;
      }
      
      // Apply returns on remaining balances
      rrsp *= (1 + inputs.expectedReturn / 100);
      tfsa *= (1 + inputs.expectedReturn / 100);
      nonRegistered *= (1 + inputs.expectedReturn / 100);
      
      // Calculate taxes (only RRSP and non-registered withdrawals are taxable)
      const taxableIncome = rrspWithdrawal + nonRegisteredWithdrawal + governmentBenefits + inputs.pensionIncome;
      const federalTax = calculateFederalTax(taxableIncome);
      const provincialTax = calculateProvincialTax(taxableIncome);
      const totalTax = federalTax + provincialTax;
      
      const totalWithdrawal = rrspWithdrawal + nonRegisteredWithdrawal + tfsaWithdrawal;
      const netIncome = totalWithdrawal + governmentBenefits + inputs.pensionIncome - totalTax;
      
      results.push({
        age,
        year,
        startingValue: previousYear.endingValue,
        contributions: 0,
        returns: (rrsp + tfsa + nonRegistered) * (inputs.expectedReturn / 100),
        withdrawals: totalWithdrawal,
        endingValue: rrsp + tfsa + nonRegistered,
        taxableIncome,
        taxPaid: totalTax,
        netIncome
      });
    }
    
    setProjection(results);
    setIsCalculating(false);
  };

  const getSuccessRate = () => {
    if (projection.length === 0) return 0;
    const lastYear = projection[projection.length - 1];
    return lastYear.endingValue > 0 ? 100 : 0;
  };

  const getSafeWithdrawalRate = () => {
    if (projection.length === 0) return 0;
    const retirementStart = projection.find(p => p.age === inputs.retirementAge);
    if (!retirementStart || retirementStart.startingValue <= 0) return 0;
    return (inputs.desiredAnnualIncome / retirementStart.startingValue) * 100;
  };

  const getPlanSummary = () => {
    if (projection.length === 0) {
      return {
        status: 'none' as const,
        title: 'No projection yet',
        message: 'Enter your details and run a projection to see if your plan looks sustainable.'
      };
    }

    const successRate = getSuccessRate();
    const withdrawalRate = getSafeWithdrawalRate();

    if (successRate === 0) {
      return {
        status: 'danger' as const,
        title: 'Plan is at high risk',
        message:
          'Your portfolio is projected to run out before your life expectancy. Consider lowering your desired income, increasing savings, or delaying retirement.'
      };
    }

    if (withdrawalRate > 6) {
      return {
        status: 'warning' as const,
        title: 'Plan may be aggressive',
        message:
          'Your withdrawal rate is above 6%. Historically, lower withdrawal rates are more sustainable, especially with market volatility and inflation.'
      };
    }

    return {
      status: 'safe' as const,
      title: 'Plan looks broadly sustainable',
      message:
        'At your current assumptions, your portfolio is projected to last through your life expectancy with money left over.'
    };
  };

  const chartData = projection.map(p => ({
    age: p.age,
    total: p.endingValue,
    withdrawals: p.withdrawals,
    netIncome: p.netIncome,
    taxPaid: p.taxPaid
  }));

  const assetDistribution = [
    { name: 'RRSP', value: inputs.currentRRSP, color: '#3b82f6' },
    { name: 'TFSA', value: inputs.currentTFSA, color: '#10b981' },
    { name: 'Non-Registered', value: inputs.currentNonRegistered, color: '#f59e0b' }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)] items-start mb-8">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-full px-3 py-1 mb-3">
              <CheckCircle className="h-3 w-3" />
              Canadian-focused retirement drawdown model
            </p>
            <h1 className="text-4xl font-bold text-slate-900 mb-3">
              Canadian Retirement Drawdown Planner
            </h1>
            <p className="text-lg text-slate-700 mb-4">
              Model your RRSP, TFSA, and non-registered withdrawals using 2024 federal + Ontario tax brackets, CPP/OAS, and inflation-adjusted income targets.
            </p>
            <div className="space-y-2 text-sm text-slate-700">
              <p>
                Built for Canadian DIY investors, pre-retirees, and planners who want to see if their portfolio can fund their spending through retirement.
              </p>
              <p className="text-xs text-slate-500">
                Educational tool only. Not tax, investment, or financial advice. Assumptions are simplified and may not match your exact situation.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            <Card className="border-emerald-100 bg-emerald-50/60">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm text-emerald-900">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  Important disclaimer
                </CardTitle>
                <CardDescription className="text-xs text-emerald-900/80">
                  This tool is for educational and illustrative purposes only. It does not provide financial, tax, or investment advice. Please consult a qualified professional before making any decisions.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Target className="h-4 w-4" />
                  How to use this tool
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 text-xs text-slate-600 space-y-2">
                <ul className="list-disc list-inside space-y-1">
                  <li>Start with the default assumptions, then tweak ages, balances, and income to match your situation.</li>
                  <li>Click <span className="font-semibold">“Calculate Retirement Projection”</span> to see year‑by‑year balances, income, and estimated taxes.</li>
                  <li>Use the charts and table to see whether your portfolio is projected to last to your life expectancy.</li>
                </ul>
                <p>
                  Assumptions: 2024 Canadian federal + Ontario tax brackets, simple RRSP‑first withdrawal order, constant real return, and inflation‑adjusted spending. Real life is messier—treat this as a rough planning aid, not a precise tax engine.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Retirement Parameters
              </CardTitle>
              <CardDescription>
                Enter your current financial situation and retirement goals
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="basic" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="basic">Basic Info</TabsTrigger>
                  <TabsTrigger value="assets">Current Assets</TabsTrigger>
                  <TabsTrigger value="income">Retirement Income</TabsTrigger>
                </TabsList>
                
                <TabsContent value="basic" className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="currentAge">Current Age</Label>
                      <Input
                        id="currentAge"
                        type="number"
                        min={18}
                        max={100}
                        value={inputs.currentAge}
                        onChange={(e) => {
                          const value = parseInt(e.target.value) || 0;
                          const next = { ...inputs, currentAge: value };
                          setInputs(next);

                          if (next.retirementAge <= next.currentAge) {
                            setValidationMessage('Retirement age should be greater than your current age.');
                          } else if (next.lifeExpectancy <= next.retirementAge) {
                            setValidationMessage('Life expectancy should be greater than your retirement age.');
                          } else {
                            setValidationMessage(null);
                          }
                        }}
                      />
                    </div>
                    <div>
                      <Label htmlFor="retirementAge">Retirement Age</Label>
                      <Input
                        id="retirementAge"
                        type="number"
                        min={30}
                        max={100}
                        value={inputs.retirementAge}
                        onChange={(e) => {
                          const value = parseInt(e.target.value) || 0;
                          const next = { ...inputs, retirementAge: value };
                          setInputs(next);

                          if (next.retirementAge <= next.currentAge) {
                            setValidationMessage('Retirement age should be greater than your current age.');
                          } else if (next.lifeExpectancy <= next.retirementAge) {
                            setValidationMessage('Life expectancy should be greater than your retirement age.');
                          } else {
                            setValidationMessage(null);
                          }
                        }}
                      />
                    </div>
                    <div>
                      <Label htmlFor="lifeExpectancy">Life Expectancy</Label>
                      <Input
                        id="lifeExpectancy"
                        type="number"
                        min={60}
                        max={120}
                        value={inputs.lifeExpectancy}
                        onChange={(e) => {
                          const value = parseInt(e.target.value) || 0;
                          const next = { ...inputs, lifeExpectancy: value };
                          setInputs(next);

                          if (next.retirementAge <= next.currentAge) {
                            setValidationMessage('Retirement age should be greater than your current age.');
                          } else if (next.lifeExpectancy <= next.retirementAge) {
                            setValidationMessage('Life expectancy should be greater than your retirement age.');
                          } else {
                            setValidationMessage(null);
                          }
                        }}
                      />
                    </div>
                    <div>
                      <Label htmlFor="annualContribution">Annual Contribution</Label>
                      <Input
                        id="annualContribution"
                        type="number"
                        min={0}
                        value={inputs.annualContribution}
                        onChange={(e) => setInputs({...inputs, annualContribution: parseInt(e.target.value) || 0})}
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        Total you plan to add across RRSP/TFSA each year until retirement.
                      </p>
                    </div>
                  </div>
                </TabsContent>
                
                <TabsContent value="assets" className="space-y-4">
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <Label htmlFor="currentRRSP">Current RRSP Balance ($)</Label>
                      <Input
                        id="currentRRSP"
                        type="number"
                        value={inputs.currentRRSP}
                        onChange={(e) => setInputs({...inputs, currentRRSP: parseInt(e.target.value) || 0})}
                      />
                    </div>
                    <div>
                      <Label htmlFor="currentTFSA">Current TFSA Balance ($)</Label>
                      <Input
                        id="currentTFSA"
                        type="number"
                        value={inputs.currentTFSA}
                        onChange={(e) => setInputs({...inputs, currentTFSA: parseInt(e.target.value) || 0})}
                      />
                    </div>
                    <div>
                      <Label htmlFor="currentNonRegistered">Current Non-Registered Balance ($)</Label>
                      <Input
                        id="currentNonRegistered"
                        type="number"
                        value={inputs.currentNonRegistered}
                        onChange={(e) => setInputs({...inputs, currentNonRegistered: parseInt(e.target.value) || 0})}
                      />
                    </div>
                  </div>
                </TabsContent>
                
                <TabsContent value="income" className="space-y-4">
                  <div className="grid grid-cols-1 gap-4">
                    <div>
                      <Label htmlFor="desiredAnnualIncome">Desired Annual Income ($)</Label>
                      <Input
                        id="desiredAnnualIncome"
                        type="number"
                        min={0}
                        value={inputs.desiredAnnualIncome}
                        onChange={(e) => setInputs({...inputs, desiredAnnualIncome: parseInt(e.target.value) || 0})}
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        Target before-tax income in retirement, including CPP, OAS, and any pension income.
                      </p>
                    </div>
                    <div>
                      <Label htmlFor="expectedReturn">Expected Annual Return (%)</Label>
                      <Input
                        id="expectedReturn"
                        type="number"
                        step="0.1"
                        min={-5}
                        max={15}
                        value={inputs.expectedReturn}
                        onChange={(e) => setInputs({...inputs, expectedReturn: parseFloat(e.target.value) || 0})}
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        Long-term stock-heavy portfolios often assume 4–7% before inflation. Be conservative.
                      </p>
                    </div>
                    <div>
                      <Label htmlFor="inflationRate">Inflation Rate (%)</Label>
                      <Input
                        id="inflationRate"
                        type="number"
                        step="0.1"
                        min={0}
                        max={10}
                        value={inputs.inflationRate}
                        onChange={(e) => setInputs({...inputs, inflationRate: parseFloat(e.target.value) || 0})}
                      />
                      <p className="mt-1 text-xs text-slate-500">
                        Long-term Canadian inflation has often been around 2%. Higher inflation erodes purchasing power.
                      </p>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label htmlFor="cppMonthly">CPP Monthly ($)</Label>
                        <Input
                          id="cppMonthly"
                          type="number"
                          value={inputs.cppMonthly}
                          onChange={(e) => setInputs({...inputs, cppMonthly: parseInt(e.target.value) || 0})}
                        />
                      </div>
                      <div>
                        <Label htmlFor="oasMonthly">OAS Monthly ($)</Label>
                        <Input
                          id="oasMonthly"
                          type="number"
                          value={inputs.oasMonthly}
                          onChange={(e) => setInputs({...inputs, oasMonthly: parseInt(e.target.value) || 0})}
                        />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="pensionIncome">Other Pension Income ($)</Label>
                      <Input
                        id="pensionIncome"
                        type="number"
                        value={inputs.pensionIncome}
                        onChange={(e) => setInputs({...inputs, pensionIncome: parseInt(e.target.value) || 0})}
                      />
                    </div>
                  </div>
                </TabsContent>
              </Tabs>
              
              <Button
                onClick={calculateProjection}
                className="w-full mt-6"
                disabled={isCalculating}
              >
                {isCalculating ? 'Calculating...' : 'Calculate Retirement Projection'}
              </Button>

              {validationMessage && (
                <p className="mt-2 text-sm text-red-600">
                  {validationMessage}
                </p>
              )}

              {!validationMessage && (
                <p className="mt-2 text-xs text-slate-500">
                  Tip: Start with reasonable assumptions (e.g., retirement 60–70, life expectancy 90–100, returns 3–6%)
                  and adjust to see how your plan changes.
                </p>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PiggyBank className="h-5 w-5" />
                  Current Assets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={assetDistribution}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {assetDistribution.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="mt-4 space-y-2">
                  {assetDistribution.map((asset) => (
                    <div key={asset.name} className="flex justify-between items-center">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: asset.color }} />
                        <span className="text-sm">{asset.name}</span>
                      </div>
                      <span className="font-semibold">${asset.value.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {projection.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Target className="h-5 w-5" />
                    Key Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(() => {
                    const summary = getPlanSummary();
                    if (summary.status === 'none') return null;
                    return (
                      <div
                        className={`rounded-md border p-3 text-sm ${
                          summary.status === 'danger'
                            ? 'border-red-200 bg-red-50 text-red-800'
                            : summary.status === 'warning'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        }`}
                      >
                        <p className="font-semibold mb-1">{summary.title}</p>
                        <p>{summary.message}</p>
                      </div>
                    );
                  })()}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm text-slate-600">Success Rate</span>
                      <Badge variant={getSuccessRate() === 100 ? "default" : "destructive"}>
                        {getSuccessRate()}%
                      </Badge>
                    </div>
                    <Progress value={getSuccessRate()} className="h-2" />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <span className="text-sm text-slate-600">Withdrawal Rate</span>
                      <span className="font-semibold">{getSafeWithdrawalRate().toFixed(2)}%</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-slate-600">Total at Retirement</span>
                      <span className="font-semibold">
                        ${projection.find(p => p.age === inputs.retirementAge)?.startingValue.toLocaleString() || 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-sm text-slate-600">Final Balance</span>
                      <span className="font-semibold">
                        ${projection[projection.length - 1]?.endingValue.toLocaleString() || 0}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>

        {projection.length > 0 && (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    Portfolio Value Over Time
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="age" />
                      <YAxis tickFormatter={(value) => `$${(value / 1000000).toFixed(1)}M`} />
                      <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                      <Area type="monotone" dataKey="total" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
        
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    Annual Income & Taxes
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="age" />
                      <YAxis tickFormatter={(value) => `$${(value / 1000).toFixed(0)}K`} />
                      <Tooltip formatter={(value: number) => `$${value.toLocaleString()}`} />
                      <Legend />
                      <Line type="monotone" dataKey="netIncome" stroke="#10b981" strokeWidth={2} name="Net Income" />
                      <Line type="monotone" dataKey="taxPaid" stroke="#ef4444" strokeWidth={2} name="Tax Paid" />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
        
            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Year-by-Year Projection</CardTitle>
                <CardDescription>
                  Detailed breakdown of portfolio values, withdrawals, income, and taxes each year.
                </CardDescription>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Age</TableHead>
                      <TableHead>Year</TableHead>
                      <TableHead className="text-right">Starting Value</TableHead>
                      <TableHead className="text-right">Contributions</TableHead>
                      <TableHead className="text-right">Returns</TableHead>
                      <TableHead className="text-right">Withdrawals</TableHead>
                      <TableHead className="text-right">Ending Value</TableHead>
                      <TableHead className="text-right">Taxable Income</TableHead>
                      <TableHead className="text-right">Tax Paid</TableHead>
                      <TableHead className="text-right">Net Income</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {projection.map((p) => (
                      <TableRow key={p.year}>
                        <TableCell>{p.age}</TableCell>
                        <TableCell>{p.year}</TableCell>
                        <TableCell className="text-right">
                          ${p.startingValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.contributions.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.returns.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.withdrawals.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.endingValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.taxableIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.taxPaid.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                        <TableCell className="text-right">
                          ${p.netIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </>
        )}
        
        <Card className="mt-8">
          <CardHeader>
            <CardTitle>FAQ & assumptions</CardTitle>
            <CardDescription>
              Quick answers about how this tool works and what it is (and isn’t) meant for.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-slate-700 space-y-4">
            <div>
              <h3 className="font-semibold mb-1">What does this tool do?</h3>
              <p>
                It simulates your RRSP, TFSA, and non-registered balances from today through retirement, using a simple withdrawal order (RRSP first, then non-registered, then TFSA), and estimates income taxes using 2024 Canadian federal and Ontario tax brackets.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-1">What assumptions are built in?</h3>
              <ul className="list-disc list-inside space-y-1">
                <li>Constant annual return and inflation rate that you choose.</li>
                <li>CPP and OAS are entered as monthly amounts and treated as fully taxable income.</li>
                <li>RRSP withdrawals and non-registered withdrawals are taxed; TFSA withdrawals are tax-free.</li>
                <li>Tax rules are simplified and may not capture every credit, deduction, or edge case.</li>
              </ul>
            </div>
            <div>
              <h3 className="font-semibold mb-1">Is this financial or tax advice?</h3>
              <p>
                No. This is an educational, illustrative tool only. It is not personalized financial, tax, or investment advice. Always confirm numbers with a qualified professional before making important decisions.
              </p>
            </div>
            <div className="text-xs text-slate-500">
              Not affiliated with the CRA or any government agency. Results are estimates only and may differ from your actual tax situation.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}