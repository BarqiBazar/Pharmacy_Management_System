import { useSettings } from "@/hooks/useSettings";

export const ReportHeader = () => {
  const { settings } = useSettings();

  return (
    <>
      <header className="w-full text-center">
        {/* Store name — big heading. Editable in Settings (Pharmacy Name). */}
        <h1 className="text-xl font-bold uppercase leading-tight m-0">
          {settings?.clinicName}
        </h1>

        {settings?.clinicLocation && (
          <p className="text-xs m-0">{settings.clinicLocation}</p>
        )}

        {/* Phone numbers — editable in Settings. */}
        {settings?.clinicContactNumber && (
          <p className="text-xs m-0">{settings.clinicContactNumber}</p>
        )}
        {settings?.clinicSecondContactNumber && (
          <p className="text-xs m-0">{settings.clinicSecondContactNumber}</p>
        )}

        {settings?.licenseNumber && (
          <p className="text-xs m-0 font-semibold">
            Drug Lic. #: {settings.licenseNumber}
          </p>
        )}
      </header>
    </>
  );
};
