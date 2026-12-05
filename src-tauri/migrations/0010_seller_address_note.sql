-- The footer is a note now, printed below the order, beside the fine print at the foot
ALTER TABLE seller_addresses RENAME COLUMN footer TO note;
