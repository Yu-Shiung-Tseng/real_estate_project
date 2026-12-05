import PropTypes from "prop-types";

const ACCENT_CLASSES = {
  blue: "bg-[#E6F1F3] text-[#0F4C5C]",
  green: "bg-[#ECFDF5] text-[#166534]",
  red: "bg-[#FEF2F2] text-[#991B1B]",
  orange: "bg-[#FEF7E6] text-[#92400E]",
  amber: "bg-[#FEF7E6] text-[#92400E]",
  "blue-gray": "bg-[#EFEDE7] text-[#3F4959]",
};

export function StatisticsCard({ color, icon, title, value, footer }) {
  const accent = ACCENT_CLASSES[color] || ACCENT_CLASSES.blue;

  return (
    <div className="rounded-xl border border-[#DEDBD2] bg-white min-w-0">
      <div className="flex items-center justify-between gap-3 p-4">
        <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${accent}`}>
          {icon}
        </div>
        <div className="min-w-0 flex-1 text-right">
          <p className="text-xs font-semibold text-[#596374]">{title}</p>
          <p className="mt-0.5 text-xl sm:text-2xl font-bold leading-tight text-[#141923] tabular-nums break-words">
            {value}
          </p>
        </div>
      </div>
      {footer && (
        <div className="border-t border-[#ECEAE2] px-4 py-2.5 text-xs text-[#475162]">
          {footer}
        </div>
      )}
    </div>
  );
}

StatisticsCard.defaultProps = {
  color: "blue",
  footer: null,
};

StatisticsCard.propTypes = {
  color: PropTypes.string,
  icon: PropTypes.node.isRequired,
  title: PropTypes.node.isRequired,
  value: PropTypes.node.isRequired,
  footer: PropTypes.node,
};

StatisticsCard.displayName = "/src/widgets/cards/statistics-card.jsx";

export default StatisticsCard;
