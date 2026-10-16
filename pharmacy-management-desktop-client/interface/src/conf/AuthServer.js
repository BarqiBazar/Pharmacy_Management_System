const getServerLink = async () => {
    try {
        let backendUrl = "http://localhost:8200/";
        const saved = await window.electronAPI.getServerUrl();
        console.log("Fetched server URL from store:", saved);
        // An unset server address comes back as "" - keep the localhost default
        // instead of sending requests to the app's own file:// path.
        if (typeof saved === "string" && /^https?:\/\/.+/i.test(saved.trim())) {
          backendUrl = saved.trim();
        }

        return {
            backendDesktopUrl: backendUrl,
        };
    } catch (error) {
        console.error("Error fetching settings", error);
        return { backendDesktopUrl: "http://localhost:8200/" };
    }
};

export default getServerLink;
