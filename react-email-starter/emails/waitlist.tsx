import {
    Body,
    Button,
    Column,
    Container,
    Head,
    Heading,
    Hr,
    Html,
    Img,
    Link,
    Preview,
    Row,
    Section,
    Tailwind,
    Text,
} from '@react-email/components';

interface WaitlistEmailProps {
    email: string;
}

export const WaitlistEmail = ({ email }: WaitlistEmailProps) => {
    return (
        <Html>
            <Head />
            <Preview>
                Role Weaver Waitlist
            </Preview>
            <Tailwind>
                <Body className="mx-auto my-auto bg-black px-2 font-sans">
                    <Container className="mx-auto my-[40px] max-w-[465px] rounded border border-neutral-800 border-solid p-[20px]">
                        <Section 
                        className="mt-[32px]">
                            <Img
                                src="https://acaqzbtxrwoozsgosvzm.supabase.co/storage/v1/object/public/rw/Role%20Weaver.png"
                                width="130"
                                height="80"
                                alt="Role Weaver Logo"
                                className="mx-auto"
                            />
                        </Section>
                        <Heading className="mx-0 my-[20px] p-0 text-center font-bold text-[24px] text-[#F5F3EC]">
                            Your Place is Secured
                        </Heading>
                        <Text className='text-[#d1d1d1] font-normal leading-[1.5] text-center mb-6'>
                            You’ve stepped into <strong>Role Weaver</strong> — a living cinematic universe where unfinished stories wait for you to uncover them.
                        </Text>
                        <Section className='bg-[#141418] border border-[#2c2c32] p-6 rounded mb-6'>
                            <Text className='text-[#c7c7c7] m-0 leading-[1.5] text-center'>
                                Secrets linger in the shadows. Challenges are waiting to test you.
                                The first lores will be revealed only to early dreamers like you.
                                <em>Stay close — whispers travel fast in this world.</em>
                            </Text>
                        </Section>
                        <Section className='flex items-center justify-center mb-6'>
                        {/* <Link href={loreLink}>
                            <Button className='bg-[#141418] border border-[#2c2c32] px-6 h-10 rounded-full flex items-center justify-center'>
                                <Text className='text-white font-bold'>
                                    Unseal Rex's First File
                                </Text>
                            </Button>
                        </Link> */}
                        </Section>
                        <Text className='text-[#8f8f99] text-sm leading-[1.5] text-center mt-10'>
                            You’re among the first. More drops are coming soon.
                            <br />Until then — keep watching the shadows.
                        </Text>
                    </Container>
                </Body>
            </Tailwind>
        </Html>
    )
}

WaitlistEmail.PreviewProps = {
    email: "komieterj@gmail.com"
}

export default WaitlistEmail;