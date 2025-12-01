"use client";

import * as React from "react";
import { cn } from "./lib/utils";
import { Label } from "./label";

export interface FormFieldProps {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}

const FormField = React.forwardRef<HTMLDivElement, FormFieldProps>(
  ({ label, error, helperText, required, children, className }, ref) => {
    const id = React.useId();

    return (
      <div ref={ref} className={cn("space-y-2", className)}>
        {label && (
          <Label htmlFor={id} required={required}>
            {label}
          </Label>
        )}
        <div>
          {React.Children.map(children, (child) => {
            if (React.isValidElement(child)) {
              return React.cloneElement(
                child as React.ReactElement<{
                  id?: string;
                  error?: boolean;
                  "aria-invalid"?: boolean;
                  "aria-describedby"?: string;
                }>,
                {
                  id,
                  error: !!error,
                  "aria-invalid": !!error,
                  "aria-describedby": error
                    ? `${id}-error`
                    : helperText
                      ? `${id}-helper`
                      : undefined,
                },
              );
            }
            return child;
          })}
        </div>
        {error && (
          <p
            id={`${id}-error`}
            className="text-sm text-error-500 animate-fade-in"
          >
            {error}
          </p>
        )}
        {!error && helperText && (
          <p id={`${id}-helper`} className="text-sm text-muted-foreground">
            {helperText}
          </p>
        )}
      </div>
    );
  },
);

FormField.displayName = "FormField";

export type FormProps = React.FormHTMLAttributes<HTMLFormElement>;

const Form = React.forwardRef<HTMLFormElement, FormProps>(
  ({ className, ...props }, ref) => {
    return <form ref={ref} className={cn("space-y-6", className)} {...props} />;
  },
);

Form.displayName = "Form";

export { Form, FormField };
