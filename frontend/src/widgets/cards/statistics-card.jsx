import {
  Card,
  CardBody,
  CardFooter,
  Typography,
} from "@material-tailwind/react";
import PropTypes from "prop-types";

const ICON_BG_CLASSES = {
  blue: "from-blue-600 to-blue-400 shadow-blue-500/30",
  green: "from-green-600 to-green-400 shadow-green-500/30",
  red: "from-red-600 to-red-400 shadow-red-500/30",
  orange: "from-orange-600 to-orange-400 shadow-orange-500/30",
  indigo: "from-indigo-600 to-indigo-400 shadow-indigo-500/30",
  purple: "from-purple-600 to-purple-400 shadow-purple-500/30",
  cyan: "from-cyan-600 to-cyan-400 shadow-cyan-500/30",
  amber: "from-amber-600 to-amber-400 shadow-amber-500/30",
  "blue-gray": "from-blue-gray-700 to-blue-gray-500 shadow-blue-gray-500/30",
};

export function StatisticsCard({ color, icon, title, value, footer }) {
  const iconGradient = ICON_BG_CLASSES[color] || ICON_BG_CLASSES.blue;

  return (
    <Card className="border border-blue-gray-100 shadow-sm min-w-0">
      <CardBody className="flex items-center justify-between gap-3 p-4">
        <div
          className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-gradient-to-tr ${iconGradient} text-white shadow-md`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1 text-right">
          <Typography variant="small" className="font-normal text-blue-gray-600 text-xs sm:text-sm">
            {title}
          </Typography>
          <Typography variant="h4" color="blue-gray" className="text-xl sm:text-2xl font-bold leading-tight break-words">
            {value}
          </Typography>
        </div>
      </CardBody>
      {footer && (
        <CardFooter className="border-t border-blue-gray-50 p-4">
          {footer}
        </CardFooter>
      )}
    </Card>
  );
}

StatisticsCard.defaultProps = {
  color: "blue",
  footer: null,
};

StatisticsCard.propTypes = {
  color: PropTypes.oneOf([
    "white",
    "blue-gray",
    "gray",
    "brown",
    "deep-orange",
    "orange",
    "amber",
    "yellow",
    "lime",
    "light-green",
    "green",
    "teal",
    "cyan",
    "light-blue",
    "blue",
    "indigo",
    "deep-purple",
    "purple",
    "pink",
    "red",
  ]),
  icon: PropTypes.node.isRequired,
  title: PropTypes.node.isRequired,
  value: PropTypes.node.isRequired,
  footer: PropTypes.node,
};

StatisticsCard.displayName = "/src/widgets/cards/statistics-card.jsx";

export default StatisticsCard;
