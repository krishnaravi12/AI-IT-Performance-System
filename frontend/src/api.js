import axios from "axios";

const BASE_URL = "http://localhost:8000";

export const getLiveData = (range = "1h") => {
  return axios.get(`${BASE_URL}/live?range=${range}`);
};

export const downloadReport = (range = "1h") => {
  return axios.get(`${BASE_URL}/report?range=${range}`, {
    responseType: "blob",
  });
};
