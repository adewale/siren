import {edits,documents} from './edits.mjs';
import {record} from './differential.mjs';
import {verifyCheckout} from '../tools/checkout.mjs';
verifyCheckout();
record('mutations',await edits(documents(),Number(process.env.MUTATIONS??6000),Number(process.env.SEED??424242)),false);
