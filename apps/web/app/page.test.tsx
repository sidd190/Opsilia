import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";

// Simple component test
function TestComponent() {
  return <div>Hello Test</div>;
}

describe("Testing Setup", () => {
  it("should render component", () => {
    render(<TestComponent />);
    expect(screen.getByText("Hello Test")).toBeInTheDocument();
  });

  it("should pass basic assertion", () => {
    expect(1 + 1).toBe(2);
  });
});
