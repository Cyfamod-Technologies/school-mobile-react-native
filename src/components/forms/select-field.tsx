import {
  Controller,
  type Control,
  type FieldValues,
  type Path,
} from "react-hook-form";
import { Select, type SelectOption } from "~/components/ui/select";

interface SelectFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: Path<T>;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function SelectField<T extends FieldValues>({
  control,
  name,
  options,
  ...selectProps
}: SelectFieldProps<T>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field: { value, onChange }, fieldState: { error } }) => (
        <Select
          {...selectProps}
          value={value ?? ""}
          onValueChange={onChange}
          options={options}
          error={error?.message}
        />
      )}
    />
  );
}
