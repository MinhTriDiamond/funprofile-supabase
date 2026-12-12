/** @vitest-environment jsdom */
// Audit repro: desired safety assertions intentionally expose current defects.
import { afterEach, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import {getDisabledTokens,BSC_MAINNET,BTC_MAINNET} from '../../src/lib/chainTokenMapping';
import { useBtcTransactionPolling } from '../../src/hooks/useBtcTransactionPolling';
vi.mock('../../src/hooks/useBtcManualConfirmFlag',()=>({fetchBtcManualConfirmEnabled:async()=>false}));
const address='bc1qsynthetic_audit_recipient';
const tx={txid:'ab'.repeat(32),vout:[{scriptpubkey_address:address,value:10000}],status:{confirmed:true,block_time:0}};
async function flush(){await act(async()=>{for(let i=0;i<20;i++)await Promise.resolve();});}
afterEach(()=>{cleanup();vi.useRealTimers();vi.unstubAllGlobals();});
it('must not claim a transaction confirmed 10 minutes before this send intent',async()=>{
 vi.useFakeTimers();const old={...tx,status:{confirmed:true,block_time:Math.floor(Date.now()/1000)-600}};
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>[old]})));
 const {result}=renderHook(()=>useBtcTransactionPolling(address,0.0001,true));await flush();
 expect(result.current.status).not.toBe('found');
});
it('must not publish a found result after stop cancels a pending scan',async()=>{
 vi.useFakeTimers();const resolvers:((value:unknown)=>void)[]=[];
 vi.stubGlobal('fetch',vi.fn(()=>new Promise(resolve=>resolvers.push(resolve))));
 const {result}=renderHook(()=>useBtcTransactionPolling(address,0.0001,true));
 act(()=>result.current.stop());
 await act(async()=>{resolvers.forEach(resolve=>resolve({ok:true,json:async()=>[{...tx,status:{confirmed:false}}]}));});await flush();
 expect(result.current.status).not.toBe('found');
});

it('must disable native BTC when BSC is selected',()=>{expect(getDisabledTokens(BSC_MAINNET)).toContain('BTC');});
it('must disable EVM tokens when Bitcoin is selected',()=>{expect(getDisabledTokens(BTC_MAINNET)).toContain('BNB');});
