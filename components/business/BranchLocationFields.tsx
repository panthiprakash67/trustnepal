"use client";

export type BranchLocationFieldValues = {
  branch_name: string;
  province: string;
  district: string;
  municipality: string;
  address: string;
  google_maps_url: string;
  latitude: string;
  longitude: string;
  phone: string;
  email: string;
};

type Props = {
  values: BranchLocationFieldValues;
  onChange: (field: keyof BranchLocationFieldValues, value: string) => void;
  nameLabel?: string;
};

const fields: { key: keyof BranchLocationFieldValues; label: string; placeholder: string; type?: string; wide?: boolean }[] = [
  { key: "branch_name", label: "Location Name *", placeholder: "e.g. Kathmandu Main Office" },
  { key: "province", label: "Province (Optional)", placeholder: "Enter province" },
  { key: "district", label: "District (Optional)", placeholder: "Enter district" },
  { key: "municipality", label: "Municipality (Optional)", placeholder: "Enter municipality" },
  { key: "address", label: "Full Address (Optional)", placeholder: "Enter complete location address", wide: true },
  { key: "google_maps_url", label: "Google Maps Link (Optional)", placeholder: "Paste Google Maps share link", type: "url", wide: true },
  { key: "phone", label: "Contact Number (Optional)", placeholder: "Enter contact number", type: "tel" },
  { key: "email", label: "Email (Optional)", placeholder: "Enter location email", type: "email" },
  { key: "latitude", label: "Latitude (Optional)", placeholder: "e.g. 27.7172" },
  { key: "longitude", label: "Longitude (Optional)", placeholder: "e.g. 85.3240" },
];

export default function BranchLocationFields({ values, onChange, nameLabel = "Location Name *" }: Props) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {fields.map(field => (
        <div key={field.key} className={field.wide ? "sm:col-span-2" : ""}>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            {field.key === "branch_name" ? nameLabel : field.label}
          </label>
          <input
            type={field.type || "text"}
            required={field.key === "branch_name"}
            value={values[field.key]}
            onChange={event => onChange(field.key, event.target.value)}
            placeholder={field.placeholder}
            className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-gray-900"
          />
          {field.key === "google_maps_url" && <p className="mt-1 text-xs text-gray-500">Paste this location's Google Maps share link.</p>}
        </div>
      ))}
    </div>
  );
}
