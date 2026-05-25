export const getApiData = (response) => response?.data?.data || {};

export const getApiList = (response, key) => {
  const value = getApiData(response)?.[key];
  return Array.isArray(value) ? value : [];
};

export const getApiItem = (response, key) => getApiData(response)?.[key] || null;

export const getApiErrorMessage = (error, fallback = "Please try again.") => {
  const details = error?.response?.data?.errors;
  if (Array.isArray(details) && details.length) {
    return details.join(", ");
  }

  return error?.response?.data?.message || fallback;
};