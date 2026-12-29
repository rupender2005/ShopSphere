import api from "./api";
import handleServiceError from "../utils/errorHandler";

const updateUser = async (userData) => {
  try {
    const response = await api.put("/users", userData);
    return response.data;
  } catch (error) {
    throw handleServiceError(error, "userService", "updateUser");
  }
};

const deleteUser = async () => {
  try {
    const response = await api.delete("/users");
    return response.data;
  } catch (error) {
    throw handleServiceError(error, "userService", "deleteUser");
  }
};

export default { updateUser, deleteUser };
