import { Outlet } from 'react-router-dom';
import { Header } from "./pages/index.js";

const Layout = () => {
    return (
        <div className="px-2 overflow-hidden" style={{ minHeight: "calc(100vh - 150px)" }}>
            <div className="w-full">
                <Header />
            </div>

            {/* Main content */}
            <div className="w-full">
                <Outlet />
            </div>
        </div>
    );
};

export default Layout;
