import React, { useEffect, useMemo, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";

const INPUT_CLASS =
  "w-full h-9 rounded border border-[#C9C4B8] bg-white px-2.5 text-sm text-[#141923] placeholder:text-[#596374] focus:border-[#0F4C5C] focus:outline-none disabled:bg-[#F4F2EC] disabled:text-[#596374]";
const LABEL_CLASS = "block text-xs font-medium text-[#3F4959] mb-1";

export function MortgageCalculator({ defaultUnitPrice = 0 }) {
  const [showMortgageCalc, setShowMortgageCalc] = useState(false);
  const [mortgageInput, setMortgageInput] = useState({
    unitPrice: defaultUnitPrice || 0,
    pings: 30,
    parkingPrice: 200,
    downPayment: 0,
  });
  const [loanConfig, setLoanConfig] = useState({ years: 30, rate: 2.2 });

  const estimatedTotalPriceWan =
    mortgageInput.unitPrice * mortgageInput.pings + mortgageInput.parkingPrice;
  const minDownPaymentWan = Number((estimatedTotalPriceWan * 0.2).toFixed(1));
  const effectiveDownPaymentWan = Math.max(mortgageInput.downPayment, minDownPaymentWan);
  const loanAmountWan = estimatedTotalPriceWan - effectiveDownPaymentWan;
  const loanPct =
    estimatedTotalPriceWan > 0 ? (loanAmountWan / estimatedTotalPriceWan) * 100 : 0;

  const monthlyPayment = useMemo(() => {
    const principal = loanAmountWan * 10000;
    const monthlyRate = loanConfig.rate / 100 / 12;
    const months = loanConfig.years * 12;
    if (principal <= 0) return 0;
    if (monthlyRate === 0) return Math.round(principal / months);
    const payment =
      (principal * monthlyRate * Math.pow(1 + monthlyRate, months)) /
      (Math.pow(1 + monthlyRate, months) - 1);
    return Math.round(payment);
  }, [loanAmountWan, loanConfig.rate, loanConfig.years]);

  useEffect(() => {
    if (defaultUnitPrice > 0) {
      setMortgageInput((prev) => {
        const newTotal = defaultUnitPrice * prev.pings + prev.parkingPrice;
        return {
          ...prev,
          unitPrice: defaultUnitPrice,
          downPayment: Number((newTotal * 0.2).toFixed(1)),
        };
      });
    }
  }, [defaultUnitPrice]);

  useEffect(() => {
    setMortgageInput((prev) =>
      prev.downPayment < minDownPaymentWan
        ? { ...prev, downPayment: minDownPaymentWan }
        : prev
    );
  }, [minDownPaymentWan]);

  return (
    <div className="rounded border border-[#DEDBD2] bg-white">
      <button
        type="button"
        role="switch"
        aria-checked={showMortgageCalc}
        aria-label="切換顯示房貸試算工具"
        onClick={() => setShowMortgageCalc((prev) => !prev)}
        className="flex w-full items-center justify-between px-3.5 py-3 text-left hover:bg-[#F4F2EC] transition-colors cursor-pointer"
      >
        <div>
          <h3 className="text-sm font-bold text-[#141923]">房貸試算</h3>
          <p className="text-xs text-[#596374]">獨立工具，不影響查詢</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded border border-[#C9C4B8] bg-white px-2 py-1 text-xs font-semibold text-[#3F4959]">
          {showMortgageCalc ? "收合" : "展開"}
          <ChevronDownIcon
            className={`h-3.5 w-3.5 transition-transform ${
              showMortgageCalc ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      {showMortgageCalc && (
        <div className="border-t border-[#DEDBD2] p-3.5 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="m-unit-price" className={LABEL_CLASS}>
                單價 (萬/坪)
              </label>
              <input
                id="m-unit-price"
                type="number"
                step="0.1"
                className={INPUT_CLASS}
                value={mortgageInput.unitPrice}
                onChange={(e) =>
                  setMortgageInput((prev) => ({
                    ...prev,
                    unitPrice: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>
            <div>
              <label htmlFor="m-pings" className={LABEL_CLASS}>
                坪數
              </label>
              <input
                id="m-pings"
                type="number"
                className={INPUT_CLASS}
                value={mortgageInput.pings}
                onChange={(e) =>
                  setMortgageInput((prev) => ({
                    ...prev,
                    pings: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="m-parking" className={LABEL_CLASS}>
                車位 (萬)
              </label>
              <input
                id="m-parking"
                type="number"
                className={INPUT_CLASS}
                value={mortgageInput.parkingPrice}
                onChange={(e) =>
                  setMortgageInput((prev) => ({
                    ...prev,
                    parkingPrice: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="m-down" className="text-xs font-medium text-[#3F4959]">
                  自備 (萬)
                </label>
                {mortgageInput.downPayment <= minDownPaymentWan && (
                  <span className="text-xs font-semibold text-[#B91C1C] tabular-nums">
                    ≥{Math.round(minDownPaymentWan)}
                  </span>
                )}
              </div>
              <input
                id="m-down"
                type="number"
                className={INPUT_CLASS}
                value={mortgageInput.downPayment}
                onChange={(e) =>
                  setMortgageInput((prev) => ({
                    ...prev,
                    downPayment: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="m-ltv" className={LABEL_CLASS}>
                成數 (%)
              </label>
              <input
                id="m-ltv"
                type="number"
                disabled
                className={INPUT_CLASS}
                value={loanPct.toFixed(1)}
              />
            </div>
            <div>
              <label htmlFor="m-rate" className={LABEL_CLASS}>
                年利率 (%)
              </label>
              <input
                id="m-rate"
                type="number"
                step="0.1"
                className={INPUT_CLASS}
                value={loanConfig.rate}
                onChange={(e) =>
                  setLoanConfig((prev) => ({
                    ...prev,
                    rate: parseFloat(e.target.value) || 0,
                  }))
                }
              />
            </div>
          </div>

          <div className="mt-1 rounded border border-[#B9D4DA] bg-[#E6F1F3] p-3 tabular-nums">
            <div className="flex items-center justify-between border-b border-[#B9D4DA] pb-1.5 text-xs">
              <span className="text-[#0B3B48]">預估總價</span>
              <span className="font-bold text-[#0B3B48]">
                {Math.round(estimatedTotalPriceWan).toLocaleString()} 萬
              </span>
            </div>
            <div className="pt-2">
              <p className="text-xs text-[#0B3B48]">30 年本息均攤月付</p>
              <p className="mt-0.5 text-xl font-bold text-[#0F4C5C]">
                NT$ {monthlyPayment.toLocaleString()}
                <span className="ml-1 text-xs font-normal text-[#3F4959]">/月</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MortgageCalculator;
