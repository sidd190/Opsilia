interface PasswordStrengthIndicatorProps {
  password: string;
  strength: {
    score: number;
    label: string;
    color: string;
  };
  showRequirements?: boolean;
}

export function PasswordStrengthIndicator({
  password,
  strength,
  showRequirements = true,
}: PasswordStrengthIndicatorProps) {
  if (password.length === 0) return null;

  return (
    <div className="mt-2">
      <div className="flex gap-1 mb-1.5">
        {[1, 2, 3, 4].map((level) => (
          <div
            key={level}
            className={`h-1 flex-1 rounded-full transition-all duration-300 ${
              level <= strength.score ? strength.color : "bg-gray-200"
            }`}
          />
        ))}
      </div>
      {strength.label && (
        <div>
          <p className="text-xs text-gray-600">
            Password strength:{" "}
            <span
              className={
                strength.score >= 3
                  ? "text-green-600 font-medium"
                  : strength.score >= 2
                    ? "text-yellow-600"
                    : "text-red-600"
              }
            >
              {strength.label}
            </span>
          </p>
          {showRequirements && strength.score < 3 && (
            <p className="text-xs text-gray-500 mt-1">
              {strength.score < 2
                ? "Minimum 8 characters with uppercase, lowercase, and numbers"
                : "Stronger password recommended for better security"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
