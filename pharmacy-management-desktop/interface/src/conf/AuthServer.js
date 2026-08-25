const getServerLink = async () => {
    try {
        let backendUrl = "http://localhost:8200/";

        return {
            backendDesktopUrl: backendUrl,
        };
    } catch (error) {
        console.error("Error fetching settings", error);
        return { backendDesktopUrl: "http://localhost:8200/" };
    }
};

export default getServerLink;
