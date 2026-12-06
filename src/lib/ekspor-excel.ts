export type SelExcel = string | number | boolean | null;

export type TabelExcel = {
  nama: string;
  kolom: string[];
  baris: SelExcel[][];
};
