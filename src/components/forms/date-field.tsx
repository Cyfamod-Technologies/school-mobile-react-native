import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";
import DateTimeField from "~/components/forms/date-time-field";

interface DateFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  label: string;
  hint?: string;
  minimumDate?: Date;
  maximumDate?: Date;
  /** Capture a date only (no time) — stores "yyyy-MM-dd". */
  dateOnly?: boolean;
}

/**
 * React Hook Form wrapper around {@link DateTimeField} (mirrors `SelectField`).
 * Opens the native date/time picker and stores the formatted string on the form.
 */
export function DateField<T extends FieldValues>({
  control,
  name,
  ...fieldProps
}: DateFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <DateTimeField
          {...fieldProps}
          value={value ?? ""}
          onChange={onChange}
          error={error?.message}
        />
      )}
    />
  );
}
