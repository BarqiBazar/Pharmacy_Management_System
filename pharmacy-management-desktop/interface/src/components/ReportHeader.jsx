import { useSettings } from "@/hooks/useSettings";

export const ReportHeader = () => {
  const { settings } = useSettings();

  return (
    <>
      <header className="flex items-start gap-2 w-full">
        <article className="m-0 w-[30%]">
          <img
            src={settings?.logo}
            alt="logo"
            className="h-24 w-24 object-cover border border-gray-200"
          />
        </article>
        <article className="m-0 w-[70%]">
          <p className="font-semibold text-center m-0">
            {settings?.clinicName}
          </p>
          <p className="text-xs text-center m-0">{settings?.clinicLocation}</p>
          <p className="text-xs text-center m-0">
            {settings?.clinicContactNumber}
          </p>
          <p className="text-xs text-center m-0">
            {settings?.clinicSecondContactNumber}
          </p>
          {settings?.licenseNumber && (
            <p className="text-xs text-center m-0 font-semibold">
              Drug Lic. #: {settings.licenseNumber}
            </p>
          )}
        </article>
      </header>
    </>
  );
};
