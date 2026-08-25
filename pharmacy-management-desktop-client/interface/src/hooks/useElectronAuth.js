import { useContext } from "react";
import { AuthContext } from "../providers/AuthProvider";

/**
 * Reads auth state from the global AuthProvider. Single async load happens at
 * app mount; every consumer here gets stable references and no extra electron
 * round-trips.
 */
export const useElectronAuth = () => useContext(AuthContext);
