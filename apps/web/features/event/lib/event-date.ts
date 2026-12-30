export const formatDate = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString([], {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

export const today = () => new Date().toLocaleDateString("sv");
