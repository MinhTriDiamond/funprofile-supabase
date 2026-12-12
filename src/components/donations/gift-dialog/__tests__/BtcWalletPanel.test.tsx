/** @vitest-environment jsdom */
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {BtcWalletPanel} from '../BtcWalletPanel';
afterEach(cleanup);
it('requires a real 64-character txid for lookup and clearly distinguishes stopping monitoring from payment cancellation',()=>{
 const lookup=vi.fn(),stop=vi.fn();render(<BtcWalletPanel bip21Url="bitcoin:1BoatSLRHtKNngkdXEeobR76b53LETtpyT?amount=0.0001" recipientAddress="1BoatSLRHtKNngkdXEeobR76b53LETtpyT" amount="0.0001" pollingStatus="polling" txid={null} onCancel={stop} onLookupTxid={lookup}/>);
 const input=screen.getByLabelText(/Dán mã giao dịch Bitcoin/);const button=screen.getByText('Kiểm tra txid (không gửi BTC)') as HTMLButtonElement;
 expect(button.disabled).toBe(true);fireEvent.change(input,{target:{value:'ab'.repeat(32)}});expect(button.disabled).toBe(false);fireEvent.click(button);expect(lookup).toHaveBeenCalledWith('ab'.repeat(32));
 expect(screen.getByText(/Phí do ví Bitcoin tính/)).toBeTruthy();expect(screen.queryByText(/MetaMask không gửi được/)).toBeNull();
 fireEvent.click(screen.getByText('Dừng theo dõi'));expect(stop).toHaveBeenCalledTimes(1);
});
